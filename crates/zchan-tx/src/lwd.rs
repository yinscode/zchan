//! A small lightwalletd client: the `CompactTxStreamer` calls zchan needs, as gRPC over
//! HTTP/2 with hand-written protobuf messages (no code generation, no protoc).
//!
//! It is polite to a shared public server: at most four requests are in flight, every
//! request has a timeout, and a busy or unavailable server is retried with growing,
//! jittered delays. [`crate::node::Node`] adds the caching on top.

use std::time::Duration;

use prost::Message;

use crate::{Error, Result};

const SERVICE: &str = "cash.z.wallet.sdk.rpc.CompactTxStreamer";
/// Requests in flight at once.
const IN_FLIGHT: usize = 4;
/// How long one attempt may take, from request to the end of the reply.
const DEADLINE: Duration = Duration::from_secs(60);
/// Delays before each retry of a busy or unreachable server (plus up to 50% jitter).
const BACKOFF_MS: [u64; 4] = [1_000, 2_000, 4_000, 8_000];

// gRPC status codes that matter here.
const NOT_FOUND: u32 = 5;
const RESOURCE_EXHAUSTED: u32 = 8;
const UNAVAILABLE: u32 = 14;

#[derive(Clone, PartialEq, Message)]
pub struct Empty {}

#[derive(Clone, PartialEq, Message)]
pub struct BlockId {
    #[prost(uint64, tag = "1")]
    pub height: u64,
    #[prost(bytes = "vec", tag = "2")]
    pub hash: Vec<u8>,
}

#[derive(Clone, PartialEq, Message)]
pub struct ChainMetadata {
    #[prost(uint32, tag = "3")]
    pub ironwood_commitment_tree_size: u32,
}

#[derive(Clone, PartialEq, Message)]
pub struct CompactTxIn {
    /// Internal byte order.
    #[prost(bytes = "vec", tag = "1")]
    pub prevout_txid: Vec<u8>,
    #[prost(uint32, tag = "2")]
    pub prevout_index: u32,
}

/// What a wallet needs of an action: enough to grow the tree, see a spend, and decrypt
/// a note sent to it.
#[derive(Clone, PartialEq, Message)]
pub struct CompactAction {
    #[prost(bytes = "vec", tag = "1")]
    pub nullifier: Vec<u8>,
    #[prost(bytes = "vec", tag = "2")]
    pub cmx: Vec<u8>,
    #[prost(bytes = "vec", tag = "3")]
    pub ephemeral_key: Vec<u8>,
    /// The first 52 bytes of the note ciphertext.
    #[prost(bytes = "vec", tag = "4")]
    pub ciphertext: Vec<u8>,
}

#[derive(Clone, PartialEq, Message)]
pub struct BlockRange {
    #[prost(message, optional, tag = "1")]
    pub start: Option<BlockId>,
    #[prost(message, optional, tag = "2")]
    pub end: Option<BlockId>,
    /// `PoolType` values; empty means every shielded pool.
    #[prost(int32, repeated, tag = "3")]
    pub pool_types: Vec<i32>,
}

/// The pool a block range is asked for (`PoolType`).
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Pool {
    Transparent = 1,
    Ironwood = 4,
}

/// Heights per block-range request.
pub const RANGE: u32 = 1_000;

#[derive(Clone, PartialEq, Message)]
pub struct CompactTx {
    #[prost(uint64, tag = "1")]
    pub index: u64,
    /// Internal byte order.
    #[prost(bytes = "vec", tag = "2")]
    pub txid: Vec<u8>,
    /// Transparent inputs; a coinbase's null input is left out.
    #[prost(message, repeated, tag = "7")]
    pub vin: Vec<CompactTxIn>,
    #[prost(message, repeated, tag = "9")]
    pub ironwood_actions: Vec<CompactAction>,
}

#[derive(Clone, PartialEq, Message)]
pub struct CompactBlock {
    #[prost(uint64, tag = "2")]
    pub height: u64,
    /// Internal byte order.
    #[prost(bytes = "vec", tag = "3")]
    pub hash: Vec<u8>,
    #[prost(message, repeated, tag = "7")]
    pub vtx: Vec<CompactTx>,
    #[prost(message, optional, tag = "8")]
    pub chain_metadata: Option<ChainMetadata>,
}

#[derive(Clone, PartialEq, Message)]
pub struct TxFilter {
    /// Internal byte order.
    #[prost(bytes = "vec", tag = "3")]
    pub hash: Vec<u8>,
}

#[derive(Clone, PartialEq, Message)]
pub struct RawTransaction {
    #[prost(bytes = "vec", tag = "1")]
    pub data: Vec<u8>,
    /// The mined height; 0 in the mempool, `u64::MAX` when not on the main chain.
    #[prost(uint64, tag = "2")]
    pub height: u64,
}

#[derive(Clone, PartialEq, Message)]
pub struct SendResponse {
    #[prost(int32, tag = "1")]
    pub error_code: i32,
    #[prost(string, tag = "2")]
    pub error_message: String,
}

#[derive(Clone, PartialEq, Message)]
pub struct TreeState {
    #[prost(uint64, tag = "2")]
    pub height: u64,
    #[prost(string, tag = "3")]
    pub hash: String,
    /// Hex of the serialized commitment tree (`z_gettreestate`'s `finalState`).
    #[prost(string, tag = "7")]
    pub ironwood_tree: String,
}

#[derive(Clone, PartialEq, Message)]
pub struct GetAddressUtxosArg {
    #[prost(string, repeated, tag = "1")]
    pub addresses: Vec<String>,
    #[prost(uint64, tag = "2")]
    pub start_height: u64,
    #[prost(uint32, tag = "3")]
    pub max_entries: u32,
}

#[derive(Clone, PartialEq, Message)]
pub struct AddressUtxo {
    /// Internal byte order.
    #[prost(bytes = "vec", tag = "1")]
    pub txid: Vec<u8>,
    #[prost(int32, tag = "2")]
    pub index: i32,
    #[prost(int64, tag = "4")]
    pub value_zat: i64,
    #[prost(uint64, tag = "5")]
    pub height: u64,
    #[prost(string, tag = "6")]
    pub address: String,
}

#[derive(Clone, PartialEq, Message)]
pub struct AddressUtxoList {
    #[prost(message, repeated, tag = "1")]
    pub address_utxos: Vec<AddressUtxo>,
}

#[derive(Clone, PartialEq, Message)]
pub struct LightdInfo {
    /// "main" or "test".
    #[prost(string, tag = "4")]
    pub chain_name: String,
    #[prost(uint64, tag = "5")]
    pub sapling_activation_height: u64,
    /// Hex, e.g. "77190ad9".
    #[prost(string, tag = "6")]
    pub consensus_branch_id: String,
    #[prost(uint64, tag = "7")]
    pub block_height: u64,
}

/// A failed call: a gRPC status, or 0 when the server could not be reached at all.
#[derive(Debug)]
struct Failure {
    code: u32,
    message: String,
    /// The request may or may not have reached the server.
    ambiguous: bool,
}

pub struct Client {
    base: String,
    http: reqwest::Client,
    gate: tokio::sync::Semaphore,
    /// `ZCHAN_LWD_LOG=1`: one line per request on stderr.
    log: bool,
    sent: std::sync::atomic::AtomicU64,
}

impl Client {
    /// `grpcs://host[:port]` (TLS, port 443 by default) or `grpc://host:port` (plaintext).
    pub fn new(url: &str) -> Result<Self> {
        let base = if let Some(rest) = url.strip_prefix("grpcs://") {
            format!("https://{}", rest.trim_end_matches('/'))
        } else if let Some(rest) = url.strip_prefix("grpc://") {
            format!("http://{}", rest.trim_end_matches('/'))
        } else {
            return Err(Error::Rpc(format!("not a lightwalletd URL (grpcs://host or grpc://host:port): {url}")));
        };
        let http = reqwest::Client::builder()
            .http2_prior_knowledge()
            .connect_timeout(Duration::from_secs(10))
            .build()
            .map_err(|e| Error::Rpc(format!("lightwalletd client: {e}")))?;
        Ok(Self { base, http, gate: tokio::sync::Semaphore::new(IN_FLIGHT), log: std::env::var("ZCHAN_LWD_LOG").is_ok_and(|v| v == "1"), sent: Default::default() })
    }

    /// Whether `url` names a lightwalletd server rather than a JSON-RPC node.
    pub fn is_url(url: &str) -> bool {
        url.starts_with("grpcs://") || url.starts_with("grpc://")
    }

    /// One attempt: the response messages, or the failure.
    async fn attempt(&self, method: &str, body: &[u8]) -> std::result::Result<Vec<Vec<u8>>, Failure> {
        let unreachable = |e: reqwest::Error| Failure { code: 0, message: e.without_url().to_string(), ambiguous: true };
        let resp = self
            .http
            .post(format!("{}/{SERVICE}/{method}", self.base))
            .header("content-type", "application/grpc")
            .header("te", "trailers")
            .body(body.to_vec())
            .send()
            .await
            .map_err(unreachable)?;
        let http_status = resp.status();
        let header = |name: &str| resp.headers().get(name).and_then(|v| v.to_str().ok()).map(str::to_owned);
        let status = header("grpc-status").and_then(|s| s.parse::<u32>().ok());
        let message = header("grpc-message").unwrap_or_default();
        if !http_status.is_success() {
            let code = if http_status.as_u16() == 429 { RESOURCE_EXHAUSTED } else { UNAVAILABLE };
            return Err(Failure { code, message: format!("HTTP {http_status}"), ambiguous: false });
        }
        if let Some(code) = status.filter(|c| *c != 0) {
            return Err(Failure { code, message, ambiguous: false });
        }
        // A call that fails after its headers reports the status in the trailers.
        let body = http_body_util::BodyExt::collect(reqwest::Body::from(resp)).await.map_err(unreachable)?;
        if let Some(t) = body.trailers() {
            let get = |name: &str| t.get(name).and_then(|v| v.to_str().ok());
            if let Some(code) = get("grpc-status").and_then(|s| s.parse::<u32>().ok()).filter(|c| *c != 0) {
                return Err(Failure { code, message: get("grpc-message").unwrap_or_default().to_string(), ambiguous: false });
            }
        }
        let bytes = body.to_bytes();
        let mut frames = vec![];
        let mut rest = &bytes[..];
        while rest.len() >= 5 {
            let len = u32::from_be_bytes([rest[1], rest[2], rest[3], rest[4]]) as usize;
            if rest[0] != 0 || rest.len() < 5 + len {
                return Err(Failure { code: 0, message: "malformed gRPC frame".into(), ambiguous: true });
            }
            frames.push(rest[5..5 + len].to_vec());
            rest = &rest[5 + len..];
        }
        Ok(frames)
    }

    /// The response messages of one call, retrying a busy or unreachable server.
    /// `resend` is false for calls that must not be sent twice when the first attempt may
    /// have arrived.
    async fn frames(&self, method: &str, req: &impl Message, resend: bool) -> std::result::Result<Vec<Vec<u8>>, Failure> {
        let msg = req.encode_to_vec();
        let mut body = Vec::with_capacity(5 + msg.len());
        body.push(0);
        body.extend_from_slice(&(msg.len() as u32).to_be_bytes());
        body.extend_from_slice(&msg);
        let _permit = self.gate.acquire().await.map_err(|_| Failure { code: 0, message: "client closed".into(), ambiguous: false })?;
        let mut tries = 0;
        loop {
            // The deadline covers the whole reply: a body that stalls part-way would
            // otherwise never end.
            let reply = tokio::time::timeout(DEADLINE, self.attempt(method, &body))
                .await
                .unwrap_or_else(|_| Err(Failure { code: 0, message: format!("no complete reply in {} s", DEADLINE.as_secs()), ambiguous: true }));
            if self.log {
                let n = self.sent.fetch_add(1, std::sync::atomic::Ordering::Relaxed) + 1;
                let how = reply.as_ref().map_or_else(|f| format!("failed ({}: {})", f.code, f.message), |f| format!("{} messages", f.len()));
                eprintln!("lightwalletd #{n} {method}: {how}");
            }
            match reply {
                Ok(f) => return Ok(f),
                Err(f) => {
                    let busy = f.code == RESOURCE_EXHAUSTED || f.code == UNAVAILABLE || f.code == 0;
                    if !busy || (f.ambiguous && !resend) || tries == BACKOFF_MS.len() {
                        return Err(f);
                    }
                    tokio::time::sleep(jittered(BACKOFF_MS[tries])).await;
                    tries += 1;
                }
            }
        }
    }

    async fn unary<R: Message + Default>(&self, method: &str, req: &impl Message, resend: bool) -> std::result::Result<R, Failure> {
        let frames = self.frames(method, req, resend).await?;
        let first = frames.first().ok_or(Failure { code: 0, message: "empty response".into(), ambiguous: true })?;
        R::decode(&first[..]).map_err(|e| Failure { code: 0, message: format!("bad response: {e}"), ambiguous: false })
    }

    pub async fn info(&self) -> Result<LightdInfo> {
        self.unary("GetLightdInfo", &Empty {}, true).await.map_err(|f| rpc("GetLightdInfo", f))
    }

    pub async fn latest_height(&self) -> Result<u32> {
        let b: BlockId = self.unary("GetLatestBlock", &Empty {}, true).await.map_err(|f| rpc("GetLatestBlock", f))?;
        Ok(b.height as u32)
    }

    /// The compact block at `height`, with every transaction's transparent inputs.
    pub async fn block(&self, height: u32) -> Result<CompactBlock> {
        let id = BlockId { height: height as u64, hash: vec![] };
        self.unary("GetBlock", &id, true).await.map_err(|f| rpc("GetBlock", f))
    }

    /// The compact blocks `from..=to` in one streamed reply, holding only the data of
    /// `pool`. Every height is present and in order, or the call fails.
    pub async fn range(&self, from: u32, to: u32, pool: Pool) -> Result<Vec<CompactBlock>> {
        let id = |h: u32| Some(BlockId { height: h as u64, hash: vec![] });
        let range = BlockRange { start: id(from), end: id(to), pool_types: vec![pool as i32] };
        let frames = self.frames("GetBlockRange", &range, true).await.map_err(|f| rpc("GetBlockRange", f))?;
        let mut out = Vec::with_capacity(frames.len());
        for (f, h) in frames.iter().zip(from..) {
            let b = CompactBlock::decode(&f[..]).map_err(|e| Error::Rpc(format!("lightwalletd GetBlockRange: bad block: {e}")))?;
            if b.height != h as u64 {
                return Err(Error::Rpc(format!("lightwalletd GetBlockRange: got block {} where {h} belongs", b.height)));
            }
            out.push(b);
        }
        if out.len() as u64 != (to - from) as u64 + 1 {
            return Err(Error::Rpc(format!("lightwalletd GetBlockRange {from}..={to}: {} blocks came back", out.len())));
        }
        Ok(out)
    }

    /// A transaction by internal-order txid, or `None` when the server does not know it.
    pub async fn transaction(&self, txid: &[u8; 32]) -> Result<Option<RawTransaction>> {
        match self.unary("GetTransaction", &TxFilter { hash: txid.to_vec() }, true).await {
            Ok(t) => Ok(Some(t)),
            Err(f) if f.code == NOT_FOUND || f.message.contains("not found") => Ok(None),
            Err(f) => Err(rpc("GetTransaction", f)),
        }
    }

    /// Broadcasts a raw transaction. It is not sent twice if the first attempt may have
    /// reached the server.
    pub async fn send(&self, raw: &[u8]) -> Result<()> {
        let tx = RawTransaction { data: raw.to_vec(), height: 0 };
        let r: SendResponse = self.unary("SendTransaction", &tx, false).await.map_err(|f| rpc("SendTransaction", f))?;
        if r.error_code != 0 {
            return Err(Error::Rpc(format!("SendTransaction: {}", r.error_message)));
        }
        Ok(())
    }

    pub async fn tree_state(&self, height: u32) -> Result<TreeState> {
        let id = BlockId { height: height as u64, hash: vec![] };
        self.unary("GetTreeState", &id, true).await.map_err(|f| rpc("GetTreeState", f))
    }

    pub async fn utxos(&self, addresses: Vec<String>) -> Result<Vec<AddressUtxo>> {
        let arg = GetAddressUtxosArg { addresses, start_height: 0, max_entries: 0 };
        let l: AddressUtxoList = self.unary("GetAddressUtxos", &arg, true).await.map_err(|f| rpc("GetAddressUtxos", f))?;
        Ok(l.address_utxos)
    }
}

fn rpc(method: &str, f: Failure) -> Error {
    let what = if f.code == 0 { "unreachable".to_string() } else { format!("status {}", f.code) };
    Error::Rpc(format!("lightwalletd {method}: {what}: {}", f.message))
}

/// `ms` plus up to half as much again, so clients that failed together do not retry together.
fn jittered(ms: u64) -> Duration {
    let nanos = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.subsec_nanos() as u64)
        .unwrap_or(0);
    Duration::from_millis(ms + nanos % (ms / 2 + 1))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn urls() {
        assert!(Client::is_url("grpcs://testnet.zec.rocks:443"));
        assert!(!Client::is_url("http://127.0.0.1:18232/"));
        assert_eq!(Client::new("grpcs://testnet.zec.rocks:443/").unwrap().base, "https://testnet.zec.rocks:443");
        assert_eq!(Client::new("grpc://127.0.0.1:9067").unwrap().base, "http://127.0.0.1:9067");
        assert!(Client::new("http://127.0.0.1:18232/").is_err());
    }

    #[test]
    fn compact_block_round_trip() {
        let b = CompactBlock {
            height: 7,
            hash: vec![1; 32],
            vtx: vec![CompactTx {
                index: 1,
                txid: vec![2; 32],
                vin: vec![CompactTxIn { prevout_txid: vec![3; 32], prevout_index: 4 }],
                ironwood_actions: vec![CompactAction { nullifier: vec![5; 32], cmx: vec![6; 32], ephemeral_key: vec![7; 32], ciphertext: vec![8; 52] }],
            }],
            chain_metadata: Some(ChainMetadata { ironwood_commitment_tree_size: 9 }),
        };
        assert_eq!(CompactBlock::decode(&b.encode_to_vec()[..]).unwrap(), b);
    }

    #[test]
    fn jitter_stays_in_range() {
        for ms in BACKOFF_MS {
            let d = jittered(ms).as_millis() as u64;
            assert!(d >= ms && d <= ms + ms / 2);
        }
    }
}
