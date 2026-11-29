document.addEventListener('DOMContentLoaded', () => {
    // SEGURIDAD: Verificar sesión
    if (sessionStorage.getItem('adminLogueado') !== 'true') {
        window.location.href = 'login.html';
        return;
    }

    // Listas en memoria sincronizadas en tiempo real con Firebase
    let productosGlobales = [];
    let ventasGlobales = [];

    // Navegación entre pestañas del Admin
    const tabs = document.querySelectorAll('.tab-admin');
    const seccionesTab = document.querySelectorAll('.seccion-tab');

    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            tabs.forEach(t => t.classList.remove('activo'));
            seccionesTab.forEach(s => s.classList.add('oculto'));

            tab.classList.add('activo');
            const idDestino = tab.getAttribute('data-tab');
            document.getElementById(idDestino).classList.remove('oculto');
        });
    });

    // Cerrar sesión
    document.getElementById('btn-cerrar-sesion').addEventListener('click', () => {
        sessionStorage.removeItem('adminLogueado');
        window.location.href = 'index.html';
    });

    // Utilidades
    function obtenerFechaHoy() {
        const hoy = new Date();
        const anio = hoy.getFullYear();
        const mes = String(hoy.getMonth() + 1).padStart(2, '0');
        const dia = String(hoy.getDate()).padStart(2, '0');
        return `${anio}-${mes}-${dia}`;
    }

    function formatearPrecio(valor) {
        return '$ ' + Number(valor).toLocaleString('es-CO');
    }

    // =========================================================
    // APARTADO 1: PRODUCTOS E INVENTARIO
    // =========================================================
    const formProducto = document.getElementById('form-producto');
    const tablaInventario = document.getElementById('tabla-inventario');
    const buscarInventario = document.getElementById('buscar-inventario');
    const filtroCatInventario = document.getElementById('filtro-cat-inventario');

    formProducto.addEventListener('submit', async (e) => {
        e.preventDefault();

        const nombre = document.getElementById('nombre-prod').value.trim();
        const categoria = document.getElementById('categoria-prod').value;
        const precio = Number(document.getElementById('precio-prod').value);
        const archivo = document.getElementById('imagen-prod').files[0];
        const btnSubmit = formProducto.querySelector('button[type="submit"]');

        if (!archivo) return alert('Selecciona una imagen para el producto.');

        try {
            btnSubmit.disabled = true;
            btnSubmit.textContent = '⏳ Guardando en la nube...';

            await agregarProductoDB({
                nombre: nombre,
                categoria: categoria,
                precio: precio
            }, archivo);

            formProducto.reset();
            alert('✅ Producto guardado en la nube y visible en toda la tienda.');
        } catch (error) {
            console.error('Error al guardar producto:', error);
            alert('❌ Ocurrió un error al guardar el producto. Revisa tu conexión o las reglas de Firestore.');
        } finally {
            btnSubmit.disabled = false;
            btnSubmit.textContent = 'Guardar Producto';
        }
    });

    window.eliminarProducto = async function(id) {
        if (confirm('¿Eliminar este producto del inventario?')) {
            try {
                await eliminarProductoDB(id);
            } catch (error) {
                console.error('Error al eliminar producto:', error);
                alert('❌ No se pudo eliminar el producto.');
            }
        }
    };

    function renderizarInventario() {
        const texto = buscarInventario.value.toLowerCase();
        const cat = filtroCatInventario.value;

        const filtrados = productosGlobales.filter(p => {
            const coincideCat = (cat === 'Todas') || (p.categoria === cat);
            const coincideNombre = p.nombre.toLowerCase().includes(texto);
            return coincideCat && coincideNombre;
        });

        tablaInventario.innerHTML = '';
        if (filtrados.length === 0) {
            tablaInventario.innerHTML = '<tr><td colspan="5" style="text-align:center; color:#6C757D;">No hay productos que coincidan.</td></tr>';
            return;
        }

        filtrados.forEach(prod => {
            tablaInventario.innerHTML += `
                <tr>
                    <td><img src="${prod.imagen}" alt="${prod.nombre}" style="width:48px; height:48px; object-fit:cover; border-radius:8px;"></td>
                    <td><strong>${prod.nombre}</strong></td>
                    <td><span class="tag-cat" style="position:static;">${prod.categoria}</span></td>
                    <td>${formatearPrecio(prod.precio)}</td>
                    <td><button class="btn-eliminar" onclick="eliminarProducto('${prod.id}')">Eliminar</button></td>
                </tr>
            `;
        });
    }

    buscarInventario.addEventListener('input', renderizarInventario);
    filtroCatInventario.addEventListener('change', renderizarInventario);

    // =========================================================
    // APARTADO 2: VENTAS CON FILTRO Y PRECIO PERSONALIZADO
    // =========================================================
    const filtroNombreVenta = document.getElementById('filtro-nombre-venta');
    const filtroCatVenta = document.getElementById('filtro-cat-venta');
    const selectProductoVenta = document.getElementById('select-producto-venta');
    const inputCantidadVenta = document.getElementById('cantidad-venta');
    const inputPrecioPersonalizado = document.getElementById('precio-personalizado-venta');
    const vistaPreviaSubtotal = document.getElementById('vista-previa-subtotal');
    const formVenta = document.getElementById('form-venta');

    const fechaHoyEl = document.getElementById('fecha-hoy');
    const totalDiaEl = document.getElementById('total-dia');
    const tablaVentasHistorial = document.getElementById('tabla-ventas-historial');
    const filtroFechaHistorial = document.getElementById('filtro-fecha-historial');
    const filtroTextoHistorial = document.getElementById('filtro-texto-historial');
    const btnLimpiarFiltrosVentas = document.getElementById('btn-limpiar-filtros-ventas');

    // Filtra los productos disponibles dentro del <select> de ventas
    function actualizarSelectorVentas() {
        const texto = filtroNombreVenta.value.toLowerCase();
        const cat = filtroCatVenta.value;

        const filtrados = productosGlobales.filter(p => {
            const coincideCat = (cat === 'Todas') || (p.categoria === cat);
            const coincideNombre = p.nombre.toLowerCase().includes(texto);
            return coincideCat && coincideNombre;
        });

        selectProductoVenta.innerHTML = '';

        if (filtrados.length === 0) {
            selectProductoVenta.innerHTML = '<option value="">-- No se encontraron productos --</option>';
            inputPrecioPersonalizado.value = 0;
            calcularSubtotalPrevio();
            return;
        }

        filtrados.forEach(prod => {
            const option = document.createElement('option');
            option.value = prod.id;
            option.textContent = `${prod.nombre} (${prod.categoria}) - Normal: ${formatearPrecio(prod.precio)}`;
            option.setAttribute('data-precio', prod.precio);
            selectProductoVenta.appendChild(option);
        });

        cargarPrecioDelProductoSeleccionado();
    }

    // Rellena automáticamente el campo de precio editable cuando cambias de producto
    function cargarPrecioDelProductoSeleccionado() {
        const opcionSeleccionada = selectProductoVenta.options[selectProductoVenta.selectedIndex];
        if (opcionSeleccionada && opcionSeleccionada.getAttribute('data-precio')) {
            inputPrecioPersonalizado.value = opcionSeleccionada.getAttribute('data-precio');
        } else {
            inputPrecioPersonalizado.value = 0;
        }
        calcularSubtotalPrevio();
    }

    function calcularSubtotalPrevio() {
        const cant = Number(inputCantidadVenta.value) || 0;
        const precioFinal = Number(inputPrecioPersonalizado.value) || 0;
        vistaPreviaSubtotal.textContent = formatearPrecio(cant * precioFinal);
    }

    filtroNombreVenta.addEventListener('input', actualizarSelectorVentas);
    filtroCatVenta.addEventListener('change', actualizarSelectorVentas);
    selectProductoVenta.addEventListener('change', cargarPrecioDelProductoSeleccionado);
    inputCantidadVenta.addEventListener('input', calcularSubtotalPrevio);
    inputPrecioPersonalizado.addEventListener('input', calcularSubtotalPrevio);

    // Guardar venta con el precio personalizado en Firebase
    formVenta.addEventListener('submit', async (e) => {
        e.preventDefault();

        const idProducto = selectProductoVenta.value;
        const cantidad = Number(inputCantidadVenta.value);
        const precioVendido = Number(inputPrecioPersonalizado.value);
        const btnSubmitVenta = formVenta.querySelector('button[type="submit"]');

        if (!idProducto) return alert('Selecciona un producto válido.');

        const prod = productosGlobales.find(p => p.id === idProducto);
        if (!prod) return;

        const subtotal = cantidad * precioVendido;

        try {
            btnSubmitVenta.disabled = true;
            btnSubmitVenta.textContent = '⏳ Guardando venta...';

            await agregarVentaDB({
                fecha: obtenerFechaHoy(),
                nombreProducto: prod.nombre,
                categoria: prod.categoria,
                cantidad: cantidad,
                precioOriginal: prod.precio,
                precioVendido: precioVendido,
                subtotal: subtotal
            });

            inputCantidadVenta.value = 1;
            cargarPrecioDelProductoSeleccionado();
            alert(`💰 Venta registrada por ${formatearPrecio(subtotal)}`);
        } catch (error) {
            console.error('Error al guardar venta:', error);
            alert('❌ Ocurrió un error al guardar la venta.');
        } finally {
            btnSubmitVenta.disabled = false;
            btnSubmitVenta.textContent = '✅ Guardar Venta';
        }
    });

    // Mostrar total de hoy + historial filtrable
    function renderizarVentas() {
        const hoy = obtenerFechaHoy();
        fechaHoyEl.textContent = hoy;

        // 1. Calcular el total recaudado HOY
        const totalHoy = ventasGlobales
            .filter(v => v.fecha === hoy)
            .reduce((acc, v) => acc + v.subtotal, 0);
        totalDiaEl.textContent = formatearPrecio(totalHoy);

        // 2. Filtrar la tabla del historial según fecha o texto
        const fechaBuscada = filtroFechaHistorial.value;
        const textoBuscado = filtroTextoHistorial.value.toLowerCase();

        const ventasFiltradas = ventasGlobales.filter(v => {
            const coincideFecha = !fechaBuscada || (v.fecha === fechaBuscada);
            const coincideTexto = v.nombreProducto.toLowerCase().includes(textoBuscado);
            return coincideFecha && coincideTexto;
        });

        tablaVentasHistorial.innerHTML = '';
        if (ventasFiltradas.length === 0) {
            tablaVentasHistorial.innerHTML = '<tr><td colspan="5" style="text-align:center; color:#6C757D;">No hay ventas registradas con ese filtro.</td></tr>';
            return;
        }

        ventasFiltradas.forEach(v => {
            const huboRebaja = v.precioOriginal && v.precioVendido < v.precioOriginal;
            const etiquetaRebaja = huboRebaja 
                ? `<br><span style="font-size:0.75rem; color:#E05770;">(Antes: ${formatearPrecio(v.precioOriginal)})</span>` 
                : '';

            tablaVentasHistorial.innerHTML += `
                <tr>
                    <td style="font-size:0.85rem;">${v.fecha}</td>
                    <td><strong>${v.nombreProducto}</strong></td>
                    <td>${v.cantidad}</td>
                    <td>${formatearPrecio(v.precioVendido)}${etiquetaRebaja}</td>
                    <td><strong style="color:var(--menta-texto);">${formatearPrecio(v.subtotal)}</strong></td>
                </tr>
            `;
        });
    }

    filtroFechaHistorial.addEventListener('change', renderizarVentas);
    filtroTextoHistorial.addEventListener('input', renderizarVentas);
    btnLimpiarFiltrosVentas.addEventListener('click', () => {
        filtroFechaHistorial.value = '';
        filtroTextoHistorial.value = '';
        renderizarVentas();
    });

    // =========================================================
    // CONEXIÓN EN TIEMPO REAL CON FIRESTORE
    // =========================================================
    escucharProductos((productos) => {
        productosGlobales = productos;
        renderizarInventario();
        actualizarSelectorVentas();
    });

    escucharVentas((ventas) => {
        ventasGlobales = ventas;
        renderizarVentas();
    });
});