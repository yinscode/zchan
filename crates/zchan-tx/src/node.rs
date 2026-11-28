//! The chain, as zchan reads it: a Zakura node's JSON-RPC (`http://…`), or a lightwalletd
//! server (`grpcs://host[:port]`, `grpc://host:port`).
//!
//! Over lightwalletd the same calls are answered from compact blocks and raw
//! transactions, shaped like the node's JSON, so callers do not care which one they
//! have. Because the server is shared, the client asks it as little as it can:
//! - the tip is asked for at most once per block time (25 s; `ZCHAN_BLOCK_SECS`);
//! - what is buried `REORG_DEPTH` blocks deep is fetched once and kept;
//! - anything newer (an unmined transaction, an address's coins, a recent block) is kept
//!   until the tip moves, because only a new block can change it.

use std::collections::HashMap;
use std::hash::Hash;
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use serde_json::{json, Value};
use zcash_primitives::merkle_tree::read_commitment_tree;

use crate::{lwd, params, txid_from_hex, txid_hex, Error, Result};

/// Testnet's recent block time, and so how often the tip is worth asking for.
pub const BLOCK_SECS: u64 = 25;
/// Blocks this deep are treated as final.
const REORG_DEPTH: u32 = 10;
/// Zcash testnet's genesis block hash and Sapling activation height.
pub const TESTNET_GENESIS: &str = "05a60a92d99d85997cce3b87616c089f6124d7342af37106edc76126334a2c38";
const TESTNET_SAPLING: u64 = 280_000;
/// A stretch of this many blocks or more is read as ranges, not block by block.
const SHARED_BLOCKS: u32 = 8;
/// Entries per cache before it is emptied.
const CACHE_MAX: usize = 4096;

pub struct Node {
    backend: Backend,
}

enum Backend {
    Rpc { url: String, http: reqwest::Client },
    Lwd(Box<Lwd>),
}

/// Values kept for good (`None`) or until the tip leaves the height they were read at.
struct Cache<K, V>(Mutex<HashMap<K, (V, Option<u32>)>>);

impl<K: Hash + Eq, V: Clone> Cache<K, V> {
    fn new() -> Self {
        Self(Mutex::new(HashMap::new()))
    }

    fn get(&self, k: &K, tip: u32) -> Option<V> {
        let m = self.0.lock().unwrap();
        m.get(k).filter(|(_, at)| at.is_none_or(|t| t == tip)).map(|(v, _)| v.clone())
    }

    fn put(&self, k: K, v: V, at: Option<u32>) {
        let mut m = self.0.lock().unwrap();
        if m.len() >= CACHE_MAX {
            m.clear();
        }
        m.insert(k, (v, at));
    }

    fn remove(&self, k: &K) {
        self.0.lock().unwrap().remove(k);
    }
}

/// A transaction as the server last reported it: its bytes and mined height, if known.
type TxSeen = Option<(Arc<Vec<u8>>, Option<u32>)>;

struct Lwd {
    c: lwd::Client,
    block_time: Duration,
    tip: Mutex<Option<(Instant, u32)>>,
    refreshing: tokio::sync::Mutex<()>,
    info: tokio::sync::OnceCell<lwd::LightdInfo>,
    blocks: Cache<u32, Arc<lwd::CompactBlock>>,
    txs: Cache<[u8; 32], TxSeen>,
    trees: Cache<u32, String>,
    utxos: Cache<String, Arc<Vec<lwd::AddressUtxo>>>,
}

impl Lwd {
    fn new(url: &str, block_time: Duration) -> Result<Self> {
        Ok(Self {
            c: lwd::Client::new(url)?,
            block_time,
            tip: Mutex::new(None),
            refreshing: tokio::sync::Mutex::new(()),
            info: tokio::sync::OnceCell::new(),
            blocks: Cache::new(),
            txs: Cache::new(),
            trees: Cache::new(),
            utxos: Cache::new(),
        })
    }

    fn fresh_tip(&self) -> Option<u32> {
        let t = self.tip.lock().unwrap();
        t.filter(|(at, _)| at.elapsed() < self.block_time).map(|(_, h)| h)
    }

    /// The tip, asked for at most once per block time.
    async fn tip(&self) -> Result<u32> {
        if let Some(h) = self.fresh_tip() {
            return Ok(h);
        }
        let _one = self.refreshing.lock().await;
        if let Some(h) = self.fresh_tip() {
            return Ok(h);
        }
        let seen = self.c.latest_height().await?;
        let mut t = self.tip.lock().unwrap();
        // Never backwards: a cached reply can lag one already seen.
        let h = t.map_or(seen, |(_, old)| old.max(seen));
        *t = Some((Instant::now(), h));
        Ok(h)
    }

    /// A reply showed the chain is at least `h` high: the tip follows, so heights compare.
    fn learn(&self, h: u32) {
        let mut t = self.tip.lock().unwrap();
        if let Some((_, tip)) = t.as_mut() {
            *tip = (*tip).max(h);
        }
    }

    /// How long a value read at `h` is good for, seen from `tip`.
    fn keep(h: u32, tip: u32) -> Option<u32> {
        (h + REORG_DEPTH > tip).then_some(tip)
    }

    async fn block(&self, h: u32) -> Result<Arc<lwd::CompactBlock>> {
        let tip = self.tip().await?;
        if let Some(b) = self.blocks.get(&h, tip) {
            return Ok(b);
        }
        let b = Arc::new(self.c.block(h).await?);
        self.learn(h);
        self.blocks.put(h, b.clone(), Self::keep(h, tip));
        Ok(b)
    }

    async fn tx(&self, txid: &[u8; 32]) -> Result<TxSeen> {
        let tip = self.tip().await?;
        if let Some(t) = self.txs.get(txid, tip) {
            return Ok(t);
        }
        let seen: TxSeen = self.c.transaction(txid).await?.map(|t| {
            let mined = (t.height > 0 && t.height < u32::MAX as u64).then_some(t.height as u32);
            (Arc::new(t.data), mined)
        });
        let mined = seen.as_ref().and_then(|(_, h)| *h);
        if let Some(h) = mined {
            self.learn(h);
        }
        let tip = self.fresh_tip().unwrap_or(tip);
        self.txs.put(*txid, seen.clone(), mined.map_or(Some(tip), |h| Self::keep(h, tip)));
        Ok(seen)
    }

    async fn tree(&self, h: u32) -> Result<String> {
        let tip = self.tip().await?;
        if let Some(t) = self.trees.get(&h, tip) {
            return Ok(t);
        }
        let t = self.c.tree_state(h).await?.ironwood_tree;
        self.trees.put(h, t.clone(), Self::keep(h, tip));
        Ok(t)
    }

    async fn utxos(&self, address: &str) -> Result<Arc<Vec<lwd::AddressUtxo>>> {
        let tip = self.tip().await?;
        if let Some(u) = self.utxos.get(&address.to_string(), tip) {
            return Ok(u);
        }
        let u = Arc::new(self.c.utxos(vec![address.to_string()]).await?);
        self.utxos.put(address.to_string(), u.clone(), Some(tip));
        Ok(u)
    }

    async fn info(&self) -> Result<&lwd::LightdInfo> {
        self.info.get_or_try_init(|| self.c.info()).await
    }

    /// The node's JSON-RPC answer to `method`, built from lightwalletd's.
    async fn call(&self, method: &str, p: &Value) -> Result<Value> {
        let height = |v: &Value| {
            v.as_u64()
                .or_else(|| v.as_str().and_then(|s| s.parse().ok()))
                .map(|h| h as u32)
                .ok_or(Error::Rpc(format!("{method}: a height is needed over lightwalletd, got {v}")))
        };
        match method {
            "getblockcount" => Ok(json!(self.tip().await?)),
            "getblockchaininfo" => {
                let info = self.info().await?;
                // lightwalletd names only the current branch, so the activation heights are
                // the pinned library's; they are trusted only while that branch matches.
                let upgrades = match info.chain_name.as_str() {
                    "test" => {
                        let p = params::testnet();
                        let tip = self.tip().await?;
                        let ours = format!("{:08x}", params::branch_at(&p, tip + 1));
                        if !info.consensus_branch_id.eq_ignore_ascii_case(&ours) {
                            return Err(Error::Rpc(format!(
                                "lightwalletd is on branch {}, this build expects {ours} at height {}",
                                info.consensus_branch_id,
                                tip + 1
                            )));
                        }
                        upgrades_json(&p)
                    }
                    _ => Value::Null,
                };
                Ok(json!({
                    "chain": info.chain_name,
                    "blocks": self.tip().await?,
                    "consensus": {"chaintip": info.consensus_branch_id},
                    "upgrades": upgrades,
                }))
            }
            // lightwalletd serves no block before Sapling. Block 0 is only asked for to tell
            // testnet from a regtest chain, and Sapling's height does that as well.
            "getblockhash" if p[0].as_u64() == Some(0) => {
                let info = self.info().await?;
                if info.chain_name == "test" && info.sapling_activation_height == TESTNET_SAPLING {
                    return Ok(json!(TESTNET_GENESIS));
                }
                Err(Error::Rpc("getblockhash 0: not available over lightwalletd on this chain".into()))
            }
            "getblockhash" => {
                let b = self.block(height(&p[0])?).await?;
                Ok(json!(display(&b.hash)))
            }
            "getblock" => {
                let h = height(&p[0])?;
                let b = self.block(h).await?;
                let tx: Vec<Value> = match p[1].as_u64().unwrap_or(1) {
                    1 => b.vtx.iter().map(|t| json!(display(&t.txid))).collect(),
                    2 => b
                        .vtx
                        .iter()
                        .map(|t| {
                            let vin: Vec<Value> = t
                                .vin
                                .iter()
                                .map(|i| json!({"txid": display(&i.prevout_txid), "vout": i.prevout_index}))
                                .collect();
                            json!({"txid": display(&t.txid), "vin": vin})
                        })
                        .collect(),
                    v => return Err(Error::Rpc(format!("getblock: verbosity {v} is not available over lightwalletd"))),
                };
                Ok(json!({"height": h, "hash": display(&b.hash), "tx": tx}))
            }
            "getrawtransaction" => {
                let id = p[0].as_str().unwrap_or_default();
                let (raw, mined) = self
                    .tx(&txid_from_hex(id)?)
                    .await?
                    .ok_or(Error::Rpc(format!("getrawtransaction: {id} not found in mempool or best chain")))?;
                if p[1].as_u64().unwrap_or(0) == 0 {
                    return Ok(json!(hex::encode(&raw[..])));
                }
                tx_json(id, &raw, mined, self.tip().await?)
            }
            "sendrawtransaction" => {
                let raw = hex::decode(p[0].as_str().unwrap_or_default())
                    .map_err(|e| Error::Rpc(format!("sendrawtransaction: {e}")))?;
                let tx = crate::notes::parse_tx(&raw).ok_or(Error::Rpc("sendrawtransaction: not a v5/v6 transaction".into()))?;
                let id: [u8; 32] = *tx.txid().as_ref();
                self.c.send(&raw).await?;
                self.txs.remove(&id);
                Ok(json!(txid_hex(&id)))
            }
            "getaddressutxos" => {
                let mut out = vec![];
                for a in p[0]["addresses"].as_array().cloned().unwrap_or_default() {
                    for u in self.utxos(a.as_str().unwrap_or_default()).await?.iter() {
                        out.push(json!({
                            "address": u.address,
                            "txid": display(&u.txid),
                            "outputIndex": u.index,
                            "satoshis": u.value_zat,
                            "height": u.height,
                        }));
                    }
                }
                Ok(json!(out))
            }
            "z_gettreestate" => {
                let h = height(&p[0])?;
                let state = self.tree(h).await?;
                // lightwalletd sends the tree, not its root; an empty pool is the empty tree.
                let state = if state.is_empty() { "000000".to_string() } else { state };
                let bytes = hex::decode(&state).map_err(|e| Error::Rpc(format!("ironwood tree: {e}")))?;
                let tree = read_commitment_tree::<orchard::tree::MerkleHashOrchard, _, 32>(&bytes[..])
                    .map_err(|e| Error::Rpc(format!("ironwood tree: {e}")))?;
                Ok(json!({
                    "height": h,
                    "ironwood": {"commitments": {"finalState": state, "finalRoot": hex::encode(tree.root().to_bytes())}},
                }))
            }
            _ => Err(Error::Rpc(format!("{method}: not available over lightwalletd"))),
        }
    }
}

/// Display-order hex of internal-order bytes.
fn display(internal: &[u8]) -> String {
    hex::encode(internal.iter().rev().copied().collect::<Vec<u8>>())
}

/// `getblockchaininfo`'s `upgrades`, as [`params::from_node`] reads it.
fn upgrades_json(p: &zcash_protocol::local_consensus::LocalNetwork) -> Value {
    let all = [
        ("Overwinter", p.overwinter),
        ("Sapling", p.sapling),
        ("Blossom", p.blossom),
        ("Heartwood", p.heartwood),
        ("Canopy", p.canopy),
        ("NU5", p.nu5),
        ("NU6", p.nu6),
        ("NU6.1", p.nu6_1),
        ("NU6.2", p.nu6_2),
        ("NU6.3", p.nu6_3),
        ("NU7", p.nu7),
    ];
    let mut m = serde_json::Map::new();
    for (i, (name, h)) in all.into_iter().enumerate() {
        if let Some(h) = h {
            m.insert(i.to_string(), json!({"name": name, "activationheight": u32::from(h)}));
        }
    }
    Value::Object(m)
}

/// The fields zchan reads of `getrawtransaction`'s verbose form, from the raw bytes.
fn tx_json(id: &str, raw: &[u8], mined: Option<u32>, tip: u32) -> Result<Value> {
    let tx = crate::notes::parse_tx(raw).ok_or(Error::Rpc(format!("getrawtransaction: {id} is not a v5/v6 transaction")))?;
    let mut v = json!({"txid": id, "hex": hex::encode(raw), "vin": [], "vout": []});
    if let Some(t) = tx.transparent_bundle() {
        v["vin"] = t.vin.iter().map(|i| json!({"txid": display(i.prevout().hash()), "vout": i.prevout().n()})).collect();
        v["vout"] = t
            .vout
            .iter()
            .enumerate()
            .map(|(n, o)| json!({"n": n, "valueZat": u64::from(o.value()), "scriptPubKey": {"hex": hex::encode(&o.script_pubkey().0 .0)}}))
            .collect();
    }
    if let Some(b) = tx.ironwood_bundle() {
        v["ironwood"] = json!({"valueBalanceZat": i64::from(*b.value_balance())});
    }
    if let Some(h) = mined {
        v["height"] = json!(h);
        v["confirmations"] = json!(tip.max(h) + 1 - h);
    }
    Ok(v)
}

impl Node {
    /// A node at `url`: `http://…` is a Zakura node's JSON-RPC, `grpcs://…` or
    /// `grpc://…` a lightwalletd server. A URL that cannot be used fails on the first call.
    pub fn new(url: impl Into<String>) -> Self {
        let url = url.into();
        let secs = std::env::var("ZCHAN_BLOCK_SECS").ok().and_then(|s| s.parse().ok()).unwrap_or(BLOCK_SECS);
        if lwd::Client::is_url(&url) {
            if let Ok(l) = Lwd::new(&url, Duration::from_secs(secs)) {
                return Self { backend: Backend::Lwd(Box::new(l)) };
            }
        }
        Self { backend: Backend::Rpc { url, http: reqwest::Client::new() } }
    }

    /// Whether this is a lightwalletd server (no mining, a cached tip).
    pub fn is_lightwalletd(&self) -> bool {
        matches!(self.backend, Backend::Lwd(_))
    }

    pub async fn call(&self, method: &str, params: Value) -> Result<Value> {
        let (url, http) = match &self.backend {
            Backend::Rpc { url, http } => (url, http),
            Backend::Lwd(l) => return l.call(method, &params).await,
        };
        let body = json!({"jsonrpc": "2.0", "id": 1, "method": method, "params": params});
        let v: Value = http
            .post(url)
            .json(&body)
            .send()
            .await
            .map_err(|e| Error::Rpc(format!("{method}: {}", e.without_url())))?
            .json()
            .await
            .map_err(|e| Error::Rpc(format!("{method}: {}", e.without_url())))?;
        if !v["error"].is_null() {
            return Err(Error::Rpc(format!("{method}: {}", v["error"])));
        }
        Ok(v["result"].clone())
    }

    /// Over lightwalletd, the compact blocks `from..=to` with their Ironwood actions, in
    /// one request; `None` over JSON-RPC, which has no such call.
    pub async fn ironwood_blocks(&self, from: u32, to: u32) -> Result<Option<Vec<lwd::CompactBlock>>> {
        match &self.backend {
            Backend::Lwd(l) => Ok(Some(l.c.range(from, to, lwd::Pool::Ironwood).await?)),
            Backend::Rpc { .. } => Ok(None),
        }
    }

    /// The transaction in blocks `from..=to` that spends output `index` of `txid`
    /// (display order), and its height. Over lightwalletd a long stretch is read as
    /// block ranges, a thousand heights per request; a few new blocks come one by one,
    /// so watchers of different outputs share them.
    pub async fn spend_of(&self, txid: &str, index: u32, from: u32, to: u32) -> Result<Option<(String, u32)>> {
        if let Backend::Lwd(l) = &self.backend {
            if to.saturating_sub(from) >= SHARED_BLOCKS {
                let want = txid_from_hex(txid)?;
                let mut next = from;
                while next <= to {
                    let end = to.min(next + lwd::RANGE - 1);
                    for b in l.c.range(next, end, lwd::Pool::Transparent).await? {
                        for t in &b.vtx {
                            if t.vin.iter().any(|i| i.prevout_txid == want && i.prevout_index == index) {
                                return Ok(Some((display(&t.txid), b.height as u32)));
                            }
                        }
                    }
                    next = end + 1;
                }
                return Ok(None);
            }
        }
        for h in from..=to {
            let block = self.call("getblock", json!([h.to_string(), 2])).await?;
            for t in block["tx"].as_array().into_iter().flatten() {
                let spends = t["vin"].as_array().is_some_and(|vin| vin.iter().any(|i| i["txid"] == txid && i["vout"].as_u64() == Some(index as u64)));
                if spends {
                    return Ok(Some((t["txid"].as_str().unwrap_or_default().to_string(), h)));
                }
            }
        }
        Ok(None)
    }

    /// Display txids of the transactions at `height` that may hold Ironwood actions: over
    /// lightwalletd only those that do, over JSON-RPC every transaction of the block.
    pub async fn ironwood_txids(&self, height: u32) -> Result<Vec<String>> {
        if let Backend::Lwd(l) = &self.backend {
            let b = l.block(height).await?;
            return Ok(b.vtx.iter().filter(|t| !t.ironwood_actions.is_empty()).map(|t| display(&t.txid)).collect());
        }
        let block = self.block(height).await?;
        Ok(block["tx"].as_array().map(|a| a.iter().filter_map(|t| t.as_str().map(str::to_owned)).collect()).unwrap_or_default())
    }

    pub async fn blockchain_info(&self) -> Result<Value> {
        self.call("getblockchaininfo", json!([])).await
    }

    pub async fn height(&self) -> Result<u32> {
        let v = self.call("getblockcount", json!([])).await?;
        v.as_u64()
            .map(|h| h as u32)
            .ok_or(Error::Rpc("getblockcount".into()))
    }

    pub async fn generate(&self, n: u32) -> Result<()> {
        self.call("generate", json!([n])).await.map(|_| ())
    }

    /// Mines until the tip is `h`.
    pub async fn mine_to(&self, h: u32) -> Result<()> {
        let now = self.height().await?;
        if h > now {
            self.generate(h - now).await?;
        }
        Ok(())
    }

    pub async fn send(&self, raw: &[u8]) -> Result<String> {
        let v = self
            .call("sendrawtransaction", json!([hex::encode(raw)]))
            .await?;
        v.as_str()
            .map(str::to_owned)
            .ok_or(Error::Rpc("sendrawtransaction".into()))
    }

    pub async fn tx(&self, txid_display: &str) -> Result<Value> {
        self.call("getrawtransaction", json!([txid_display, 1]))
            .await
    }

    pub async fn block(&self, height: u32) -> Result<Value> {
        self.call("getblock", json!([height.to_string(), 1])).await
    }

    /// Mined height of a transaction, if it is in a block.
    pub async fn mined_height(&self, txid_display: &str) -> Result<Option<u32>> {
        let v = self.tx(txid_display).await?;
        Ok(v["height"].as_u64().map(|h| h as u32))
    }

    /// Unspent transparent outputs of an address: (txid internal order, index, zat, height).
    pub async fn utxos(&self, address: &str) -> Result<Vec<([u8; 32], u32, u64, u32)>> {
        let v = self
            .call("getaddressutxos", json!([{"addresses": [address]}]))
            .await?;
        let mut out = vec![];
        for u in v.as_array().cloned().unwrap_or_default() {
            out.push((
                crate::txid_from_hex(u["txid"].as_str().unwrap_or_default())?,
                u["outputIndex"].as_u64().unwrap_or_default() as u32,
                u["satoshis"].as_u64().unwrap_or_default(),
                u["height"].as_u64().unwrap_or_default() as u32,
            ));
        }
        Ok(out)
    }

    /// Waits (polling) until the tip reaches `h`. For networks without `generate`.
    pub async fn wait_height(&self, h: u32) -> Result<u32> {
        loop {
            let tip = self.height().await?;
            if tip >= h {
                return Ok(tip);
            }
            tokio::time::sleep(std::time::Duration::from_secs(5)).await;
        }
    }

    /// Waits until a transaction is mined; returns its height.
    pub async fn wait_mined(&self, txid_display: &str) -> Result<u32> {
        loop {
            if let Ok(Some(h)) = self.mined_height(txid_display).await {
                return Ok(h);
            }
            tokio::time::sleep(std::time::Duration::from_secs(5)).await;
        }
    }

    /// The Ironwood note commitment tree root at `height`: a current anchor for outputs.
    pub async fn ironwood_anchor(&self, height: u32) -> Result<orchard::Anchor> {
        let v = self.call("z_gettreestate", json!([height.to_string()])).await?;
        let hex_root = v["ironwood"]["commitments"]["finalRoot"]
            .as_str()
            .ok_or(Error::Rpc("z_gettreestate: no ironwood root".into()))?;
        let mut b: [u8; 32] = hex::decode(hex_root)
            .map_err(|e| Error::Rpc(format!("ironwood root: {e}")))?
            .try_into()
            .map_err(|_| Error::Rpc("ironwood root length".into()))?;
        if let Some(a) = Option::<orchard::Anchor>::from(orchard::Anchor::from_bytes(b)) {
            return Ok(a);
        }
        b.reverse();
        Option::<orchard::Anchor>::from(orchard::Anchor::from_bytes(b))
            .ok_or(Error::Rpc("ironwood root is not a field element".into()))
    }

    /// Ironwood pool value, in zatoshis, from `getblockchaininfo`.
    pub async fn pool_zat(&self, id: &str) -> Result<i64> {
        let info = self.blockchain_info().await?;
        info["valuePools"]
            .as_array()
            .and_then(|a| a.iter().find(|p| p["id"] == id))
            .and_then(|p| p["chainValueZat"].as_i64())
            .ok_or(Error::Rpc(format!("valuePools {id}")))
    }
}
