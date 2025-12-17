/* ===========================
   LocalStorage mock database
   OMS: orders
   RMS: returns
   TMS: pickup
   WMS: warehouse inspection
   ERP: result
   =========================== */

const LS_KEY = "shopx_tracking_returns_v1";

const dbDefault = {
  user: null,
  OMS: { orders: [] },
  RMS: { returns: [] },
  TMS: { pickups: [] },
  WMS: { inspections: [] },
  ERP: { results: [] },
  ui: { route: "login", orderTab: "ALL", currentOrderId: null, currentReturnId: null }
};

let db = loadDB();

function loadDB(){
  try{
    const raw = localStorage.getItem(LS_KEY);
    if(!raw) return structuredClone(dbDefault);
    const parsed = JSON.parse(raw);
    return { ...structuredClone(dbDefault), ...parsed };
  }catch{
    return structuredClone(dbDefault);
  }
}
function saveDB(){ localStorage.setItem(LS_KEY, JSON.stringify(db)); }

const $ = (id)=> document.getElementById(id);

function nowISO(){ return new Date().toISOString(); }
function fmtTime(iso){
  const d = new Date(iso);
  return d.toLocaleString("vi-VN", { hour12:false });
}
function uid(prefix){
  return `${prefix}-${Math.random().toString(16).slice(2,8)}-${Date.now().toString(36)}`;
}
function money(v){ return (v||0).toLocaleString("vi-VN") + "₫"; }

function toast(msg){
  const el = $("toast");
  el.textContent = msg;
  el.classList.remove("hidden");
  clearTimeout(toast._t);
  toast._t = setTimeout(()=> el.classList.add("hidden"), 2200);
}

function confirmModal({title="Xác nhận", body="Bạn có chắc chắn?"}){
  return new Promise((resolve)=>{
    $("modalTitle").textContent = title;
    $("modalBody").textContent = body;
    $("modal").classList.remove("hidden");
    const done = (v)=>{
      $("modal").classList.add("hidden");
      $("modalOk").onclick = null;
      $("modalCancel").onclick = null;
      resolve(v);
    };
    $("modalOk").onclick = ()=> done(true);
    $("modalCancel").onclick = ()=> done(false);
  });
}

function statusBadge(status){
  const map = {
    DELIVERED: ["Hoàn thành", "good"],
    SHIPPING: ["Đang giao", "warn"],
    PROCESSING: ["Chờ xử lý", "warn"],
    CANCELLED: ["Đã hủy", "bad"],

    RMS_RECEIVED: ["Đã tiếp nhận", "warn"],
    TMS_PICKUP: ["Đang thu hồi", "warn"],
    WMS_INSPECT: ["Đang kiểm tra", "warn"],
    DONE_REFUND: ["Hoàn tiền", "good"],
    DONE_RESTOCK: ["Nhập kho", "good"],
    REJECTED: ["Từ chối", "bad"]
  };
  const [label, cls] = map[status] || [status, "warn"];
  return `<span class="badge ${cls}">${label}</span>`;
}

/* ===========================
   Views / Router
   =========================== */
const views = {
  login: $("viewLogin"),
  orders: $("viewOrders"),
  detail: $("viewOrderDetail"),
  createReturn: $("viewCreateReturn"),
  processing: $("viewReturnProcessing"),
  returns: $("viewReturns"),
  systems: $("viewSystems")
};

function showView(route){
  Object.values(views).forEach(v=> v.classList.add("hidden"));
  views[route].classList.remove("hidden");

  document.querySelectorAll(".nav-btn").forEach(b=>{
    b.classList.toggle("active", b.dataset.route === route);
  });

  db.ui.route = route;
  saveDB();

  if(route==="orders") renderOrders();
  if(route==="detail") renderOrderDetail();
  if(route==="createReturn") renderCreateReturn();
  if(route==="processing") renderReturnProcessing();
  if(route==="returns") renderReturns();
  if(route==="systems") renderSystems();
}

function requireLogin(route){
  if(!db.user){
    showView("login");
    toast("Vui lòng đăng nhập trước.");
    return false;
  }
  showView(route);
  return true;
}

function updateAuthUI(){
  const badge = $("authBadge");
  const logout = $("btnLogout");
  if(db.user){
    badge.className = "chip";
    badge.textContent = `Xin chào: ${db.user.email}`;
    logout.classList.remove("hidden");
  }else{
    badge.className = "chip muted";
    badge.textContent = "Chưa đăng nhập";
    logout.classList.add("hidden");
  }
}

/* ===========================
   Seed demo data
   =========================== */
function seedData(){
  const t = Date.now();

  db.OMS.orders = [
    {
      id:"ORD-1001",
      createdAt: new Date(t - 1000*60*60*24*8).toISOString(),
      status:"DELIVERED",
      total:1299000,
      shipping:{ carrier:"VNPost", tracking:"VN123456789", status:"DELIVERED",
        steps:[
          { at: new Date(t - 1000*60*60*24*6).toISOString(), text:"Đã lấy hàng từ kho" },
          { at: new Date(t - 1000*60*60*24*5).toISOString(), text:"Đang trung chuyển" },
          { at: new Date(t - 1000*60*60*24*4).toISOString(), text:"Đang phát" },
          { at: new Date(t - 1000*60*60*24*4 + 1000*60*35).toISOString(), text:"Đã giao thành công" }
        ]
      },
      history:[
        { at: new Date(t - 1000*60*60*24*8).toISOString(), text:"Tạo đơn hàng" },
        { at: new Date(t - 1000*60*60*24*7).toISOString(), text:"Xác nhận thanh toán" },
        { at: new Date(t - 1000*60*60*24*6).toISOString(), text:"Đóng gói" },
        { at: new Date(t - 1000*60*60*24*6 + 1000*60*25).toISOString(), text:"Bàn giao vận chuyển" }
      ],
      items:[
        { sku:"KB-87", name:"Bàn phím cơ 87 phím", price:799000, qty:1 },
        { sku:"MS-WL", name:"Chuột không dây", price:499000, qty:1 }
      ]
    },
    {
      id:"ORD-1002",
      createdAt: new Date(t - 1000*60*60*24*3).toISOString(),
      status:"SHIPPING",
      total:2199000,
      shipping:{ carrier:"GHN", tracking:"GHN987654321", status:"SHIPPING",
        steps:[
          { at: new Date(t - 1000*60*60*24*2).toISOString(), text:"Đã lấy hàng" },
          { at: new Date(t - 1000*60*60*24*1).toISOString(), text:"Đang trung chuyển" },
          { at: new Date(t - 1000*60*60*7).toISOString(), text:"Đến bưu cục phát" }
        ]
      },
      history:[
        { at: new Date(t - 1000*60*60*24*3).toISOString(), text:"Tạo đơn hàng" },
        { at: new Date(t - 1000*60*60*24*3 + 1000*60*35).toISOString(), text:"Xác nhận thanh toán" },
        { at: new Date(t - 1000*60*60*24*2).toISOString(), text:"Đóng gói" },
        { at: new Date(t - 1000*60*60*24*2 + 1000*60*20).toISOString(), text:"Bàn giao vận chuyển" }
      ],
      items:[
        { sku:"HDMI-2M", name:"Cáp HDMI 2m", price:199000, qty:1 },
        { sku:"MON-24", name:"Màn hình 24 inch", price:2000000, qty:1 }
      ]
    }
  ];

  // One return exists (in progress) for demo
  const rmaId = "RMA-2001";
  db.RMS.returns = [{
    id: rmaId,
    orderId: "ORD-1001",
    sku: "MS-WL",
    productName: "Chuột không dây",
    reason: "DEFECT",
    severity: "MEDIUM",
    description: "Chuột bị double-click sau 1 ngày sử dụng.",
    attachments: ["mouse_issue.jpg"],
    createdAt: new Date(t - 1000*60*60*24*2).toISOString(),
    status: "WMS_INSPECT",
    timeline: [
      { at: new Date(t - 1000*60*60*24*2).toISOString(), system:"RMS", text:"Tiếp nhận yêu cầu đổi trả" },
      { at: new Date(t - 1000*60*60*24*1).toISOString(), system:"TMS", text:"Đã tạo lệnh thu hồi (pickup)" },
      { at: new Date(t - 1000*60*60*12).toISOString(), system:"TMS", text:"Đã thu hồi hàng thành công" },
      { at: new Date(t - 1000*60*60*6).toISOString(), system:"WMS", text:"Kho đã ghi nhận lô hàng & bắt đầu kiểm tra" }
    ]
  }];

  db.TMS.pickups = [
    { id: uid("PK"), rmaId, at: new Date(t - 1000*60*60*12).toISOString(), status:"PICKED_UP", note:"Đã thu hồi hàng." }
  ];
  db.WMS.inspections = [
    { id: uid("INSP"), rmaId, at: new Date(t - 1000*60*60*6).toISOString(), status:"INSPECTING", note:"Đang kiểm tra tại kho." }
  ];
  db.ERP.results = [];

  saveDB();
  toast("Đã nạp dữ liệu demo.");
}

/* ===========================
   Orders
   =========================== */
function getOrderById(id){
  return (db.OMS.orders||[]).find(o=> o.id === id) || null;
}

function renderOrders(){
  const list = $("ordersList");
  const q = ($("orderSearch").value || "").trim().toLowerCase();
  const tab = db.ui.orderTab || "ALL";

  let orders = db.OMS.orders || [];
  if(tab !== "ALL") orders = orders.filter(o=> o.status === tab);

  if(q){
    orders = orders.filter(o=>{
      const names = (o.items||[]).map(i=> i.name).join(" ").toLowerCase();
      return o.id.toLowerCase().includes(q) || names.includes(q);
    });
  }

  if(orders.length === 0){
    list.innerHTML = `<div class="card">Không có đơn hàng phù hợp.</div>`;
    return;
  }

  list.innerHTML = orders.map(o=>{
    const items = o.items?.length || 0;
    return `
      <div class="item">
        <div>
          <div class="titleline">${o.id} ${statusBadge(o.status)}</div>
          <div class="meta">Ngày đặt: ${fmtTime(o.createdAt)} • ${items} sản phẩm</div>
        </div>
        <div>
          <div class="meta">Vận chuyển</div>
          <div><b>${o.shipping?.carrier || "-"}</b></div>
          <div class="meta">Tracking: ${o.shipping?.tracking || "-"}</div>
        </div>
        <div>
          <div class="meta">Tổng tiền</div>
          <div><b>${money(o.total)}</b></div>
        </div>
        <div class="row end">
          <button class="btn primary" data-open="${o.id}">Xem chi tiết</button>
        </div>
      </div>
    `;
  }).join("");

  list.querySelectorAll("[data-open]").forEach(btn=>{
    btn.onclick = ()=>{
      db.ui.currentOrderId = btn.dataset.open;
      saveDB();
      showView("detail");
    };
  });
}

/* ===========================
   Order detail
   =========================== */
function renderOrderDetail(){
  const order = getOrderById(db.ui.currentOrderId);
  if(!order){
    toast("Không tìm thấy đơn hàng.");
    showView("orders");
    return;
  }

  $("detailHeader").innerHTML = `
    <div class="card">
      <h3>Thông tin đơn</h3>
      <div class="row space-between">
        <div>
          <div style="font-weight:950;font-size:16px">${order.id} ${statusBadge(order.status)}</div>
          <div class="muted small">Ngày đặt: ${fmtTime(order.createdAt)}</div>
        </div>
        <div class="pillBox">Tổng tiền: ${money(order.total)}</div>
      </div>
      <div class="muted small" style="margin-top:10px">
        Vận chuyển: <b>${order.shipping?.carrier || "-"}</b> • Tracking: <b>${order.shipping?.tracking || "-"}</b>
      </div>
    </div>

    <div class="card">
      <h3>Tóm tắt</h3>
      <div class="timeline">
        <div class="step done">
          <div class="dot"></div>
          <div>
            <div class="what">${order.items.length} sản phẩm</div>
            <div class="when">Có thể tạo yêu cầu đổi trả theo từng sản phẩm</div>
          </div>
        </div>
        <div class="step ${order.shipping?.status === "DELIVERED" ? "done" : "active"}">
          <div class="dot"></div>
          <div>
            <div class="what">Trạng thái giao: ${order.shipping?.status || "-"}</div>
            <div class="when">${order.shipping?.steps?.at(-1)?.at ? fmtTime(order.shipping.steps.at(-1).at) : ""}</div>
          </div>
        </div>
      </div>
    </div>
  `;

  $("shippingTimeline").innerHTML = (order.shipping?.steps || []).map((s, idx)=>{
    const cls = (order.shipping?.status === "DELIVERED" || idx < (order.shipping.steps.length-1)) ? "done" : "active";
    return `
      <div class="step ${cls}">
        <div class="dot"></div>
        <div>
          <div class="what">${s.text}</div>
          <div class="when">${fmtTime(s.at)}</div>
        </div>
      </div>
    `;
  }).join("");

  $("orderTimeline").innerHTML = (order.history||[]).map(h=>`
    <div class="step done">
      <div class="dot"></div>
      <div>
        <div class="what">${h.text}</div>
        <div class="when">${fmtTime(h.at)}</div>
      </div>
    </div>
  `).join("");

  $("itemsTable").innerHTML = `
    <div class="trow head">
      <div>Sản phẩm</div><div>SKU</div><div>Số lượng</div><div>Giá</div>
    </div>
    ${order.items.map(it=>`
      <div class="trow">
        <div><b>${it.name}</b></div>
        <div class="muted">${it.sku}</div>
        <div>${it.qty}</div>
        <div><b>${money(it.price)}</b></div>
      </div>
    `).join("")}
  `;
}

/* ===========================
   Create return (RMS input)
   =========================== */
function renderCreateReturn(){
  const order = getOrderById(db.ui.currentOrderId);
  if(!order){
    toast("Không có đơn để tạo đổi trả.");
    showView("orders");
    return;
  }

  $("returnOrderInfo").textContent = `${order.id} • ${fmtTime(order.createdAt)} • ${money(order.total)}`;
  $("returnItemSelect").innerHTML = order.items.map(it =>
    `<option value="${it.sku}">${it.name} (SKU: ${it.sku})</option>`
  ).join("");

  $("returnReason").value = "DEFECT";
  $("returnSeverity").value = "MEDIUM";
  $("returnDesc").value = "";
  $("returnFiles").value = "";
  $("filePreview").textContent = "";
}

function getItemAmount(orderId, sku){
  const order = getOrderById(orderId);
  const it = order?.items?.find(i=> i.sku === sku);
  return (it?.price || 0) * (it?.qty || 1);
}

function submitReturn(){
  const order = getOrderById(db.ui.currentOrderId);
  if(!order) return;

  const sku = $("returnItemSelect").value;
  const it = order.items.find(i=> i.sku === sku);

  const reason = $("returnReason").value;
  const severity = $("returnSeverity").value;
  const desc = ($("returnDesc").value || "").trim();
  const files = Array.from($("returnFiles").files || []).map(f=> f.name);

  if(!desc){
    toast("Vui lòng nhập mô tả tình trạng.");
    return;
  }

  const rmaId = uid("RMA");
  const created = nowISO();

  const rma = {
    id: rmaId,
    orderId: order.id,
    sku,
    productName: it?.name || sku,
    reason,
    severity,
    description: desc,
    attachments: files,
    createdAt: created,
    status: "RMS_RECEIVED",
    timeline: [
      { at: created, system:"RMS", text:"Tiếp nhận yêu cầu đổi trả" },
      { at: created, system:"TMS", text:"Đã tạo lệnh thu hồi (pickup)" }
    ]
  };

  db.RMS.returns.unshift(rma);
  db.ui.currentReturnId = rmaId;

  db.TMS.pickups.unshift({
    id: uid("PK"),
    rmaId,
    at: created,
    status: "PICKUP_CREATED",
    note: "Đã tạo lệnh thu hồi (chờ lấy)."
  });

  saveDB();
  toast(`Đã tạo yêu cầu ${rmaId}.`);
  showView("processing");
}

/* ===========================
   Return processing
   =========================== */
function getReturnById(id){
  return (db.RMS.returns||[]).find(r=> r.id === id) || null;
}

function renderReturnProcessing(){
  const rma = getReturnById(db.ui.currentReturnId);
  if(!rma){
    toast("Không tìm thấy yêu cầu đổi trả.");
    showView("returns");
    return;
  }

  $("processSummary").innerHTML = `
    <div class="card">
      <div class="muted small">Mã yêu cầu</div>
      <div style="font-weight:950;font-size:18px">${rma.id}</div>
      <div class="muted small">Đơn: ${rma.orderId}</div>
    </div>
    <div class="card">
      <div class="muted small">Sản phẩm</div>
      <div style="font-weight:950">${rma.productName}</div>
      <div class="muted small">SKU: ${rma.sku}</div>
    </div>
    <div class="card">
      <div class="muted small">Trạng thái</div>
      <div style="margin-top:8px">${statusBadge(rma.status)}</div>
      <div class="muted small" style="margin-top:10px">Tạo lúc: ${fmtTime(rma.createdAt)}</div>
    </div>
  `;

  $("processTimeline").innerHTML = rma.timeline
    .slice().sort((a,b)=> new Date(a.at) - new Date(b.at))
    .map(t=>`
      <div class="step done">
        <div class="dot"></div>
        <div>
          <div class="what">[${t.system}] ${t.text}</div>
          <div class="when">${fmtTime(t.at)}</div>
        </div>
      </div>
    `).join("");
}

function advanceReturnStep(){
  const rma = getReturnById(db.ui.currentReturnId);
  if(!rma) return;

  if(["DONE_REFUND","DONE_RESTOCK","REJECTED"].includes(rma.status)){
    toast("Yêu cầu đã có kết quả cuối.");
    return;
  }

  const t = nowISO();

  if(rma.status === "RMS_RECEIVED"){
    rma.status = "TMS_PICKUP";
    rma.timeline.push({ at: t, system:"TMS", text:"Đã thu hồi hàng thành công" });
    db.TMS.pickups.unshift({ id: uid("PK"), rmaId: rma.id, at: t, status:"PICKED_UP", note:"Đã thu hồi hàng." });
  } else if(rma.status === "TMS_PICKUP"){
    rma.status = "WMS_INSPECT";
    rma.timeline.push({ at: t, system:"WMS", text:"Kho đã ghi nhận lô hàng & bắt đầu kiểm tra" });
    db.WMS.inspections.unshift({ id: uid("INSP"), rmaId: rma.id, at: t, status:"INSPECTING", note:"Đang kiểm tra tại kho." });
  } else if(rma.status === "WMS_INSPECT"){
    // demo rule:
    // CHANGE_MIND => reject
    // severity HIGH => refund
    // else => restock
    if(rma.reason === "CHANGE_MIND"){
      rma.status = "REJECTED";
      rma.timeline.push({ at: t, system:"ERP", text:"Từ chối: trường hợp đổi ý (demo rule)" });
      db.ERP.results.unshift({ id: uid("ERP"), rmaId: rma.id, at: t, type:"REJECTED", amount:0, note:"Rejected." });
    } else if(rma.severity === "HIGH"){
      rma.status = "DONE_REFUND";
      const amount = getItemAmount(rma.orderId, rma.sku);
      rma.timeline.push({ at: t, system:"ERP", text:`Hoàn tiền: ${money(amount)}` });
      db.ERP.results.unshift({ id: uid("ERP"), rmaId: rma.id, at: t, type:"REFUND", amount, note:"Refund processed." });
    } else {
      rma.status = "DONE_RESTOCK";
      rma.timeline.push({ at: t, system:"ERP", text:"Nhập kho lại (restock)" });
      db.ERP.results.unshift({ id: uid("ERP"), rmaId: rma.id, at: t, type:"RESTOCK", amount:0, note:"Restocked." });
    }

    db.WMS.inspections.unshift({
      id: uid("INSP"),
      rmaId: rma.id,
      at: t,
      status:"DONE",
      note:`Hoàn tất kiểm tra, kết quả: ${rma.status}`
    });
  }

  saveDB();
  renderReturnProcessing();
  renderReturns();
  renderSystems();
}

let autoTimer = null;
function autoRun(){
  $("btnStopAuto").classList.remove("hidden");
  $("btnAutoRun").classList.add("hidden");
  $("btnNextStep").disabled = true;

  autoTimer = setInterval(()=>{
    const rma = getReturnById(db.ui.currentReturnId);
    if(!rma){ stopAuto(); return; }
    if(["DONE_REFUND","DONE_RESTOCK","REJECTED"].includes(rma.status)){
      stopAuto();
      toast("Đã chạy đến kết quả cuối.");
      return;
    }
    advanceReturnStep();
  }, 900);
}
function stopAuto(){
  clearInterval(autoTimer);
  autoTimer = null;
  $("btnStopAuto").classList.add("hidden");
  $("btnAutoRun").classList.remove("hidden");
  $("btnNextStep").disabled = false;
}

/* ===========================
   Returns list
   =========================== */
function renderReturns(){
  const list = $("returnsList");
  const q = ($("returnSearch").value || "").trim().toLowerCase();
  const filter = $("returnFilter").value;

  let arr = db.RMS.returns || [];
  if(filter !== "ALL") arr = arr.filter(r=> r.status === filter);

  if(q){
    arr = arr.filter(r=>
      r.id.toLowerCase().includes(q) ||
      r.orderId.toLowerCase().includes(q) ||
      (r.productName||"").toLowerCase().includes(q) ||
      (r.sku||"").toLowerCase().includes(q)
    );
  }

  if(arr.length === 0){
    list.innerHTML = `<div class="card">Chưa có yêu cầu đổi trả.</div>`;
    return;
  }

  list.innerHTML = arr.map(r=>{
    const last = r.timeline?.at(-1);
    return `
      <div class="item" style="grid-template-columns: 1.2fr .9fr .9fr auto;">
        <div>
          <div class="titleline">${r.id} ${statusBadge(r.status)}</div>
          <div class="meta">Đơn: ${r.orderId} • Tạo: ${fmtTime(r.createdAt)}</div>
          <div class="meta">Lý do: <b>${r.reason}</b> • Mức độ: <b>${r.severity}</b></div>
        </div>
        <div>
          <div class="meta">Sản phẩm</div>
          <div><b>${r.productName}</b></div>
          <div class="meta">SKU: ${r.sku}</div>
        </div>
        <div>
          <div class="meta">Cập nhật gần nhất</div>
          <div><b>${last?.system || "-"}</b></div>
          <div class="meta">${last?.at ? fmtTime(last.at) : "-"}</div>
        </div>
        <div class="row end">
          <button class="btn primary" data-open-rma="${r.id}">Xem chi tiết</button>
        </div>
      </div>
    `;
  }).join("");

  list.querySelectorAll("[data-open-rma]").forEach(btn=>{
    btn.onclick = ()=>{
      db.ui.currentReturnId = btn.getAttribute("data-open-rma");
      saveDB();
      showView("processing");
    };
  });
}

/* ===========================
   Systems page
   =========================== */
function renderSystems(){
  const stats = $("stats");
  if(!stats) return;

  const s = [
    { label:"OMS Orders", value:(db.OMS.orders||[]).length },
    { label:"RMS Returns", value:(db.RMS.returns||[]).length },
    { label:"TMS Pickups", value:(db.TMS.pickups||[]).length },
    { label:"WMS Inspections", value:(db.WMS.inspections||[]).length },
    { label:"ERP Results", value:(db.ERP.results||[]).length },
    { label:"User", value: db.user ? "Logged" : "None" }
  ];

  stats.innerHTML = s.map(x=>`
    <div class="card">
      <div class="muted small">${x.label}</div>
      <div style="font-weight:950;font-size:18px;margin-top:8px">${x.value}</div>
    </div>
  `).join("");

  $("dumpOMS").textContent = JSON.stringify(db.OMS, null, 2);
  $("dumpRMS").textContent = JSON.stringify(db.RMS, null, 2);
  $("dumpTMS").textContent = JSON.stringify(db.TMS, null, 2);
  $("dumpWMS").textContent = JSON.stringify(db.WMS, null, 2);
  $("dumpERP").textContent = JSON.stringify(db.ERP, null, 2);
}

function exportJSON(){
  const blob = new Blob([JSON.stringify(db, null, 2)], {type:"application/json"});
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "shopx-db.json";
  a.click();
  URL.revokeObjectURL(url);
}

function importJSON(file){
  const reader = new FileReader();
  reader.onload = ()=>{
    try{
      const incoming = JSON.parse(reader.result);
      db = { ...structuredClone(dbDefault), ...incoming };
      saveDB();
      updateAuthUI();
      toast("Import thành công.");
      showView(db.user ? "orders" : "login");
    }catch{
      toast("JSON không hợp lệ.");
    }
  };
  reader.readAsText(file);
}

async function clearAll(){
  const ok = await confirmModal({
    title:"Xóa dữ liệu",
    body:"Bạn có chắc chắn muốn xóa toàn bộ dữ liệu (OMS/RMS/TMS/WMS/ERP) và đăng xuất?"
  });
  if(!ok) return;
  db = structuredClone(dbDefault);
  saveDB();
  updateAuthUI();
  toast("Đã xóa dữ liệu.");
  showView("login");
}

/* ===========================
   Global search
   =========================== */
function doGlobalSearch(){
  const q = ($("globalSearch").value || "").trim().toLowerCase();
  if(!q) return;

  if(!db.user){
    toast("Đăng nhập để tìm kiếm.");
    showView("login");
    return;
  }

  const rma = (db.RMS.returns||[]).find(r=> r.id.toLowerCase() === q);
  if(rma){
    db.ui.currentReturnId = rma.id;
    saveDB();
    showView("processing");
    return;
  }

  const ord = (db.OMS.orders||[]).find(o=> o.id.toLowerCase() === q);
  if(ord){
    db.ui.currentOrderId = ord.id;
    saveDB();
    showView("detail");
    return;
  }

  showView("orders");
  $("orderSearch").value = $("globalSearch").value;
  renderOrders();
  toast("Không khớp mã chính xác, đã tìm trong danh sách đơn.");
}

/* ===========================
   Events
   =========================== */
document.querySelectorAll(".nav-btn").forEach(btn=>{
  btn.onclick = ()=> requireLogin(btn.dataset.route);
});

$("goOrders").onclick = ()=> requireLogin("orders");

$("btnSeed").onclick = seedData;
$("btnSeed2").onclick = seedData;

$("btnLogin").onclick = ()=>{
  const email = ($("loginEmail").value || "").trim();
  const pass = ($("loginPass").value || "").trim();
  if(!email || !pass){
    toast("Nhập email và mật khẩu.");
    return;
  }
  db.user = { email, loggedAt: nowISO() };
  saveDB();
  updateAuthUI();
  toast("Đăng nhập thành công.");
  showView("orders");
};

$("btnLogout").onclick = async ()=>{
  const ok = await confirmModal({ title:"Đăng xuất", body:"Bạn muốn đăng xuất?" });
  if(!ok) return;
  db.user = null;
  db.ui.currentOrderId = null;
  db.ui.currentReturnId = null;
  saveDB();
  updateAuthUI();
  toast("Đã đăng xuất.");
  showView("login");
};

$("orderSearch").addEventListener("input", renderOrders);

$("orderTabs").addEventListener("click", (e)=>{
  const b = e.target.closest(".tab");
  if(!b) return;
  $("orderTabs").querySelectorAll(".tab").forEach(x=> x.classList.remove("active"));
  b.classList.add("active");
  db.ui.orderTab = b.dataset.status;
  saveDB();
  renderOrders();
});

$("btnBackOrders").onclick = ()=> showView("orders");
$("btnCreateReturn").onclick = ()=> showView("createReturn");
$("btnBackDetail").onclick = ()=> showView("detail");

$("returnFiles").addEventListener("change", ()=>{
  const names = Array.from($("returnFiles").files || []).map(f=> f.name);
  $("filePreview").textContent = names.length ? `Đã chọn: ${names.join(", ")}` : "";
});

$("btnSubmitReturn").onclick = submitReturn;
$("btnResetReturn").onclick = renderCreateReturn;

$("btnGoReturns").onclick = ()=> showView("returns");

$("btnNextStep").onclick = advanceReturnStep;
$("btnAutoRun").onclick = autoRun;
$("btnStopAuto").onclick = stopAuto;

$("returnSearch").addEventListener("input", renderReturns);
$("returnFilter").addEventListener("change", renderReturns);

$("btnExport").onclick = exportJSON;
$("btnImport").onclick = ()=> $("importFile").click();
$("importFile").addEventListener("change", (e)=>{
  const f = e.target.files?.[0];
  if(f) importJSON(f);
  e.target.value = "";
});
$("btnClearAll").onclick = clearAll;

$("btnGlobalSearch").onclick = doGlobalSearch;
$("globalSearch").addEventListener("keydown", (e)=>{
  if(e.key === "Enter") doGlobalSearch();
});

/* ===========================
   Init
   =========================== */
updateAuthUI();
if(db.user) showView("orders");
else showView("login");
