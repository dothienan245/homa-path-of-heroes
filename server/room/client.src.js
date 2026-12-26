// The page of the trial room. Plain on purpose: two heroes, three skills, and how long an order takes.
const $ = q => document.querySelector(q), esc = t => String(t).replace(/[&<>"]/g, c => "&#" + c.charCodeAt(0) + ";");
let ws, me, s, n = 0, sent = 0, times = [], commit = "", key = "", code = "";
const say = t => { $("#say").textContent = t };
const post = async (u, card) => { const r = await fetch(u, { method: "POST", body: JSON.stringify({ card }) }); return r.json() };
const side = (name, u, el) => { const p = Math.max(0, Math.round(u.hp / u.maxHp * 100)); $(el).innerHTML = `<b>${esc(name)}</b><div class="bar"><i style="width:${p}%"></i></div><span>${Math.max(0, u.hp)} / ${u.maxHp}${u.shield ? " · khiên " + u.shield : ""}</span>` };
function draw() {
  const t = ENGINE.matchTurn(s), a = ENGINE.matchSeen(s, "a"), foe = s.enemies[0];
  side(me === "a" ? "Bạn" : "Đối thủ", { hp: a.hp, maxHp: a.maxHp, shield: a.shield }, me === "a" ? "#me" : "#foe"); side(me === "b" ? "Bạn" : "Đối thủ", foe, me === "b" ? "#me" : "#foe");
  const v = me === "a" ? s : s.ghost, can = t === me ? ENGINE.matchCan(s, me) : [];
  $("#acts").innerHTML = [0, 1, 2].map(i => { const m = v.martial?.moves?.[i]; return m ? `<button data-i="${i}" ${can.includes(i) ? "" : "disabled"}>${esc(m.name)}${m.currentCd > 0 ? " (" + m.currentCd + ")" : ""}</button>` : "" }).join("");
  if (t) say(t === me ? "Lượt của bạn" : "Chờ đối thủ");
}
const hex = b => [...new Uint8Array(b)].map(v => v.toString(16).padStart(2, "0")).join("");
async function end(res, secret) {
  const ok = hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret))) === commit;
  say((res.win === me ? "Bạn thắng" : "Bạn thua") + (res.left ? " (có người bỏ trận)" : "") + (ok ? ". Xúc xắc đúng như đã cam kết." : ". Xúc xắc KHÔNG khớp cam kết!")); $("#acts").innerHTML = "";
}
function connect() {
  ws = new WebSocket(location.origin.replace("http", "ws") + "/room/" + code + "/ws"); ws.onopen = () => ws.send(JSON.stringify({ t: "hi", key }));
  ws.onmessage = e => {
    if (e.data === "pong") return; const x = JSON.parse(e.data);
    if (x.t === "wait") say("Mã phòng: " + x.code + ". Đang chờ người thứ hai");
    if (x.t === "open") { me = x.you; commit = x.commit; const z = ENGINE.replayMatch(x); s = z.s; n = x.orders.length; draw(); if (x.end) end(x.end, x.secret) }
    if (x.t === "o") {
      s = ENGINE.matchAct(s, x.o[0], +x.o[1], x.d); n = x.i + 1; if (!s || ENGINE.matchMark(s) !== x.m) { say("Hai máy không khớp ở lượt " + n); return ws.close() }
      if (sent && x.o[0] === me) { times.push(performance.now() - sent); sent = 0; const t = [...times].sort((a, b) => a - b); $("#ms").textContent = `Độ trễ mỗi lệnh: giữa ${Math.round(t[t.length >> 1])} ms, lâu nhất ${Math.round(t[t.length - 1])} ms, ${t.length} lệnh` }
      draw();
    }
    if (x.t === "end") end(x.res, x.secret);
  };
  ws.onclose = e => { if (e.code !== 1000 && e.code !== 1008) { say("Mất kết nối, đang nối lại"); setTimeout(connect, 1500) } };
}
$("#acts").onclick = e => { const b = e.target.closest("button"); if (!b || b.disabled) return; sent = performance.now(); ws.send(JSON.stringify({ t: "o", i: n, mi: +b.dataset.i })); for (const x of $("#acts").children) x.disabled = true };
$("#hero").innerHTML = HEROES.map((h, i) => `<option value="${i}">${esc(h.n)}</option>`).join("");
const go = j => { if (j.error) return say("Không vào được phòng: " + j.error); key = j.key; code = j.code || code; $("#door").hidden = true; $("#field").hidden = false; connect() };
$("#make").onclick = async () => go(await post("/room", HEROES[$("#hero").value].c));
$("#join").onclick = async () => { code = $("#code").value.trim().toUpperCase(); go(await post("/room/" + code + "/join", HEROES[$("#hero").value].c)) };
