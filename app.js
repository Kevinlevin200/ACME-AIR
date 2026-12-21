const CITIES = { "Bogotá": "BOG", "Medellín": "MDE", "Cali": "CLO", "Cartagena": "CTG", "Barranquilla": "BAQ", "Santa Marta": "SMR" };
const VUELOS = [
  { hora: "08:00 - 10:00", precio: 180000 },
  { hora: "12:30 - 14:30", precio: 200000 },
  { hora: "17:00 - 19:00", precio: 220000 },
];

const $ = (s) => document.querySelector(s);
const go = (url) => { location.href = url; };
const db = {
  get(k, d = null) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  del(k) { try { localStorage.removeItem(k); } catch {} },
};
const money = (n) => new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(n);
const fmtDate = (d) => new Date(d + "T12:00").toLocaleDateString("es-CO", { weekday: "short", day: "numeric", month: "short" });
const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);

// Versión de datos: al actualizar se limpian los datos de prueba anteriores
if (db.get("v") !== 2) {
  ["usuario", "misVuelos", "vueloSeleccionado", "busqueda", "sesion"].forEach((k) => db.del(k));
  db.set("v", 2);
}

// Cada cuenta guarda sus propios vuelos
const vuelosKey = () => "vuelos:" + db.get("sesion").email;

// La contraseña nunca se guarda: solo un hash con sal aleatoria
const hex = (bytes) => [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
async function hashClave(clave, salt) {
  const enc = new TextEncoder();
  if (crypto.subtle) {
    const key = await crypto.subtle.importKey("raw", enc.encode(clave), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt: enc.encode(salt), iterations: 100000, hash: "SHA-256" }, key, 256);
    return hex(new Uint8Array(bits));
  }
  // Respaldo si la página no se abre por HTTPS o localhost (menos seguro)
  let x = 5381;
  for (const c of salt + clave) x = ((x * 33) ^ c.charCodeAt(0)) >>> 0;
  return "f" + x.toString(16);
}

function h(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text; // textContent evita inyección de HTML
  return e;
}

function toast(msg, next) {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add("show");
  setTimeout(() => { t.classList.remove("show"); if (next) next(); }, 1400);
}

// Pase de abordar: ruta, fecha/hora y un talón con precio y acción
function pass(v, { extra, action } = {}) {
  const p = h("article", "pass"), top = h("div", "pass-top"), route = h("div", "route");
  route.append(h("span", "", CITIES[v.origen]), h("span", "plane", "✈"), h("span", "", CITIES[v.destino]));
  top.append(route, h("p", "cities", `${v.origen} a ${v.destino}`), h("p", "meta", `${fmtDate(v.fecha)}, ${v.hora}`));
  if (extra) top.append(extra);
  const stub = h("div", "pass-stub");
  stub.append(h("span", v.codigo ? "code" : "price", v.codigo || money(v.precio)));
  if (action) stub.append(action);
  p.append(top, stub);
  return p;
}

function fillCities(select, label) {
  select.append(new Option(label, "", true, true));
  select.options[0].disabled = true;
  Object.keys(CITIES).forEach((c) => select.append(new Option(c, c)));
}

const pages = {
  login() {
    const f = $("form"), saved = db.get("recordar", "");
    f.email.value = saved;
    f.recordar.checked = !!saved;
    f.onsubmit = async (e) => {
      e.preventDefault();
      const email = f.email.value.trim().toLowerCase(), u = db.get("usuarios", {})[email];
      if (!u || (await hashClave(f.password.value, u.salt)) !== u.hash) return toast("Correo o contraseña incorrectos.");
      f.recordar.checked ? db.set("recordar", email) : db.del("recordar");
      db.set("sesion", { email, nombre: u.nombre.split(" ")[0] });
      go("dashboard.html");
    };
  },

  register() {
    const f = $("form");
    f.onsubmit = async (e) => {
      e.preventDefault();
      const d = Object.fromEntries(new FormData(f)), email = d.email.trim().toLowerCase(), usuarios = db.get("usuarios", {});
      if (usuarios[email]) return toast("Ese correo ya tiene una cuenta. Inicia sesión.");
      if (d.clave.length < 6) return toast("La contraseña debe tener al menos 6 caracteres.");
      if (d.clave !== d.clave2) return toast("Las contraseñas no coinciden.");
      const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
      usuarios[email] = { nombre: d.nombre.trim(), id: d.id.trim(), telefono: d.telefono.trim(), ciudad: d.ciudad, salt, hash: await hashClave(d.clave, salt) };
      db.set("usuarios", usuarios);
      toast("Cuenta creada. Ya puedes ingresar.", () => go("index.html"));
    };
  },

  recover() {
    const f = $("form"), msg = $("#msg");
    f.onsubmit = (e) => {
      e.preventDefault();
      msg.textContent = "Si tu correo está registrado, recibirás un enlace para restablecer la contraseña.";
      msg.classList.add("show");
      f.reset();
    };
  },

  dashboard() {
    const s = db.get("sesion"), n = db.get(vuelosKey(), []).length;
    $("h1").textContent = `Hola, ${s.nombre}`;
    if (n) $("#cuenta").textContent = n === 1 ? "1 vuelo registrado" : `${n} vuelos registrados`;
    $("#salir").onclick = () => { ["sesion", "busqueda", "vueloSeleccionado"].forEach((k) => db.del(k)); go("index.html"); };
  },

  buscar() {
    const f = $("form");
    fillCities(f.origen, "Selecciona el origen");
    fillCities(f.destino, "Selecciona el destino");
    f.salida.min = f.regreso.min = today();
    f.salida.onchange = () => { f.regreso.min = f.salida.value || today(); };
    f.ida.onchange = () => { f.regreso.disabled = f.ida.checked; if (f.ida.checked) f.regreso.value = ""; };
    f.onsubmit = (e) => {
      e.preventDefault();
      if (f.origen.value === f.destino.value) return toast("El origen y el destino deben ser distintos.");
      if (!f.ida.checked && f.regreso.value && f.regreso.value < f.salida.value) return toast("El regreso no puede ser antes de la salida.");
      db.set("busqueda", { origen: f.origen.value, destino: f.destino.value, fecha: f.salida.value, regreso: f.regreso.value });
      go("disponibles.html");
    };
  },

  disponibles() {
    const b = db.get("busqueda");
    if (!b) return go("buscar.html");
    $("#resumen").textContent = `${b.origen} a ${b.destino}, ${fmtDate(b.fecha)}`;
    VUELOS.forEach((vuelo) => {
      const btn = h("button", "btn", "Elegir");
      btn.type = "button";
      btn.onclick = () => {
        db.set("vueloSeleccionado", { origen: b.origen, destino: b.destino, fecha: b.fecha, ...vuelo });
        toast("Vuelo elegido.", () => go("checkin.html"));
      };
      $("#lista").append(pass({ origen: b.origen, destino: b.destino, fecha: b.fecha, ...vuelo }, { action: btn }));
    });
  },

  checkin() {
    const v = db.get("vueloSeleccionado");
    if (!v) { $("#vacio").hidden = false; return; }
    const f = $("#f"), u = db.get("usuarios", {})[db.get("sesion").email];
    f.hidden = false;
    $("#vuelo").append(pass(v));
    if (u) { f.nombre.value = u.nombre; f.telefono.value = u.telefono; }
    f.onsubmit = (e) => {
      e.preventDefault();
      const lista = db.get(vuelosKey(), []);
      lista.push({ ...v, nombre: f.nombre.value.trim(), telefono: f.telefono.value.trim(), codigo: Math.random().toString(36).slice(2, 8).toUpperCase() });
      db.set(vuelosKey(), lista);
      db.del("vueloSeleccionado");
      toast("Check-in confirmado.", () => go("mis-vuelos.html"));
    };
  },

  mis() {
    const lista = db.get(vuelosKey(), []), cont = $("#lista");
    if (!lista.length) {
      const vacio = h("div", "empty");
      const a = h("a", "btn", "Buscar vuelos");
      a.href = "buscar.html";
      vacio.append(h("p", "", "Todavía no tienes vuelos. Cuando hagas el check-in, tu pase aparecerá aquí."), a);
      return cont.append(vacio);
    }
    lista.forEach((v) => cont.append(pass(v, { extra: h("p", "who", `${v.nombre}, ${v.telefono}`) })));
  },
};

const page = document.body.dataset.page;
if (!["login", "register", "recover"].includes(page) && !db.get("sesion")) go("index.html");
else pages[page]();
