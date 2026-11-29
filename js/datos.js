// Configuración de Firebase (sentidos-tienda)
const firebaseConfig = {
  apiKey: "AIzaSyCKzTD12zPgDQMGYU6oO5yeairDeGC1Hxc",
  authDomain: "sentidos-tienda.firebaseapp.com",
  projectId: "sentidos-tienda",
  storageBucket: "sentidos-tienda.firebasestorage.app",
  messagingSenderId: "558752815303",
  appId: "1:558752815303:web:07b958320c7b36c52b86e2",
  measurementId: "G-R9M1N75B75"
};

// Inicializar Firebase
if (!firebase.apps.length) {
  firebase.initializeApp(firebaseConfig);
}
const db = firebase.firestore();

// Comprimir imagen a menos de 100 KB para guardarla directo en Firestore gratis
function comprimirImagen(archivo, maxAncho = 600, calidad = 0.7) {
  return new Promise((resolve, reject) => {
    const lector = new FileReader();
    lector.readAsDataURL(archivo);
    lector.onload = (evento) => {
      const img = new Image();
      img.src = evento.target.result;
      img.onload = () => {
        const canvas = document.createElement("canvas");
        let ancho = img.width;
        let alto = img.height;

        if (ancho > maxAncho) {
          alto = Math.round((alto * maxAncho) / ancho);
          ancho = maxAncho;
        }

        canvas.width = ancho;
        canvas.height = alto;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, ancho, alto);

        resolve(canvas.toDataURL("image/jpeg", calidad));
      };
      img.onerror = (err) => reject(err);
    };
    lector.onerror = (err) => reject(err);
  });
}

// --- FUNCIONES DE PRODUCTOS EN LA NUBE ---

// Escuchar productos en tiempo real
function escucharProductos(callback) {
  db.collection("productos").orderBy("creadoEn", "desc").onSnapshot((snapshot) => {
    const lista = [];
    snapshot.forEach((doc) => {
      lista.push({ id: doc.id, ...doc.data() });
    });
    callback(lista);
  });
}

// Agregar un producto nuevo
async function agregarProductoDB(producto, archivoImagen) {
  let imagenBase64 = "";
  if (archivoImagen) {
    imagenBase64 = await comprimirImagen(archivoImagen);
  }
  await db.collection("productos").add({
    ...producto,
    imagen: imagenBase64,
    creadoEn: firebase.firestore.FieldValue.serverTimestamp()
  });
}

// Editar un producto existente
async function editarProductoDB(id, datosActualizados, archivoImagen = null) {
  if (archivoImagen) {
    datosActualizados.imagen = await comprimirImagen(archivoImagen);
  }
  await db.collection("productos").doc(id).update(datosActualizados);
}

// Eliminar un producto
async function eliminarProductoDB(id) {
  await db.collection("productos").doc(id).delete();
}

// --- FUNCIONES DE VENTAS EN LA NUBE ---

// Escuchar ventas en tiempo real
function escucharVentas(callback) {
  db.collection("ventas").orderBy("fechaRegistro", "desc").onSnapshot((snapshot) => {
    const lista = [];
    snapshot.forEach((doc) => {
      lista.push({ id: doc.id, ...doc.data() });
    });
    callback(lista);
  });
}

// Registrar una venta nueva
async function agregarVentaDB(venta) {
  await db.collection("ventas").add({
    ...venta,
    fechaRegistro: firebase.firestore.FieldValue.serverTimestamp()
  });
}

// Eliminar una venta
async function eliminarVentaDB(id) {
  await db.collection("ventas").doc(id).delete();
}