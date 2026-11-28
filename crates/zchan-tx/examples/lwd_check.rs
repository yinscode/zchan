//! Checks a lightwalletd server against what zchan needs, and optionally against a
//! Zakura node's JSON-RPC: the same block, transaction, tree state and scan from both.
//! `cargo run --example lwd_check -- grpcs://testnet.zec.rocks:443 [http://127.0.0.1:18232/]`.

use serde_json::{json, Value};
use zchan_tx::{node::Node, notes};

/// The parts of a verbose transaction zchan reads.
fn facts(v: &Value) -> Value {
    let vin: Vec<Value> = v["vin"].as_array().into_iter().flatten().filter(|i| i["txid"].is_string()).map(|i| json!([i["txid"], i["vout"]])).collect();
    let vout: Vec<Value> = v["vout"].as_array().into_iter().flatten().map(|o| json!([o["valueZat"], o["scriptPubKey"]["hex"]])).collect();
    json!({"height": v["height"], "vin": vin, "vout": vout, "ironwood": v["ironwood"]["valueBalanceZat"]})
}

/// Each transaction's id and transparent inputs, from `getblock` verbosity 2.
fn spends(block: &Value) -> Vec<Value> {
    block["tx"].as_array().into_iter().flatten().map(|t| json!([t["txid"], facts(t)["vin"]])).collect()
}

#[tokio::main]
async fn main() {
    let a: Vec<String> = std::env::args().collect();
    let lwd = Node::new(a[1].clone());
    assert!(lwd.is_lightwalletd(), "the first URL must be grpcs:// or grpc://");
    let rpc = a.get(2).map(|u| Node::new(u.clone()));

    let info = lwd.blockchain_info().await.unwrap();
    let t0 = std::time::Instant::now();
    let tip = lwd.height().await.unwrap();
    for _ in 0..100 {
        assert_eq!(lwd.height().await.unwrap(), tip);
    }
    println!("chain {} at {tip}, branch {}; 100 more tip reads took {:?} (cached)", info["chain"], info["consensus"]["chaintip"], t0.elapsed());
    println!("genesis {}", lwd.call("getblockhash", json!([0])).await.unwrap());

    // The most recent settled block with an Ironwood transaction.
    let mut found = None;
    for h in (tip - 400..tip - 12).rev() {
        let ids = lwd.ironwood_txids(h).await.unwrap();
        if let Some(id) = ids.first() {
            found = Some((h, id.clone()));
            break;
        }
    }
    let (h, txid) = found.expect("no Ironwood transaction in the last 400 blocks");
    println!("block {h}, Ironwood transaction {txid}");

    let block = lwd.call("getblock", json!([h.to_string(), 2])).await.unwrap();
    let tx = lwd.tx(&txid).await.unwrap();
    let tree = lwd.call("z_gettreestate", json!([h.to_string()])).await.unwrap();
    println!("  {} transactions; this one: {}", block["tx"].as_array().unwrap().len(), facts(&tx));
    println!("  Ironwood root {}", tree["ironwood"]["commitments"]["finalRoot"]);

    if let Some(rpc) = &rpc {
        let same = |what: &str, a: Value, b: Value| {
            assert_eq!(a, b, "{what} differs");
            println!("  same {what}");
        };
        same("genesis", lwd.call("getblockhash", json!([0])).await.unwrap(), rpc.call("getblockhash", json!([0])).await.unwrap());
        same("upgrade heights", json!(format!("{:?}", zchan_tx::params::from_node(&info["upgrades"]))), json!(format!("{:?}", zchan_tx::params::from_node(&rpc.blockchain_info().await.unwrap()["upgrades"]))));
        same("block hash", lwd.call("getblockhash", json!([h])).await.unwrap(), rpc.call("getblockhash", json!([h])).await.unwrap());
        same("transaction list", lwd.block(h).await.unwrap()["tx"].clone(), rpc.block(h).await.unwrap()["tx"].clone());
        same("transparent spends", json!(spends(&block)), json!(spends(&rpc.call("getblock", json!([h.to_string(), 2])).await.unwrap())));
        same("raw transaction", lwd.call("getrawtransaction", json!([txid, 0])).await.unwrap(), rpc.call("getrawtransaction", json!([txid, 0])).await.unwrap());
        same("transaction facts", facts(&tx), facts(&rpc.tx(&txid).await.unwrap()));
        same("tree state", tree["ironwood"]["commitments"]["finalState"].clone(), rpc.call("z_gettreestate", json!([h.to_string()])).await.unwrap()["ironwood"]["commitments"]["finalState"].clone());
        same("anchor", json!(format!("{:?}", lwd.ironwood_anchor(h).await.unwrap())), json!(format!("{:?}", rpc.ironwood_anchor(h).await.unwrap())));
    }

    // A scan rebuilds the tree from the blocks and checks its root against the server's.
    let fvk = orchard::keys::FullViewingKey::from(&orchard::keys::SpendingKey::from_bytes([7; 32]).unwrap());
    let (from, to) = (h - 40, h + 10);
    let t0 = std::time::Instant::now();
    let mut scan = notes::Scanner::start(&lwd, from).await.unwrap();
    scan.update(&lwd, &fvk, to).await.unwrap();
    println!("scan {from}..{to}: root matches, {} commitments added ({:?})", notes::tree_size(&lwd, to).await.unwrap() - notes::tree_size(&lwd, from).await.unwrap(), t0.elapsed());

    let missing = lwd.mined_height(&"00".repeat(32)).await;
    println!("unknown transaction: {}", missing.err().map(|e| e.to_string()).unwrap_or_default());
    println!("ok");
}
