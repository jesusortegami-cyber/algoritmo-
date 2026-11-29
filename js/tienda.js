document.addEventListener('DOMContentLoaded', () => {
    const catalogo = document.getElementById('catalogo-productos');
    const botonesFiltro = document.querySelectorAll('.btn-filtro');
    const inputBuscador = document.getElementById('buscador');

    let productosGlobales = [];
    let categoriaActual = 'Todas';
    let textoBusqueda = '';

    // Formatear dinero en pesos colombianos (ej: $ 25.000)
    function formatearPrecio(valor) {
        return '$ ' + Number(valor).toLocaleString('es-CO');
    }

    // Función principal para mostrar los productos filtrados
    function renderizarCatalogo() {
        catalogo.innerHTML = '';

        // Filtrar por categoría y por texto escrito en el buscador
        const filtrados = productosGlobales.filter(prod => {
            const coincideCategoria = (categoriaActual === 'Todas') || (prod.categoria === categoriaActual);
            const coincideNombre = prod.nombre.toLowerCase().includes(textoBusqueda.toLowerCase());
            return coincideCategoria && coincideNombre;
        });

        // Si no hay productos aún o ningún producto coincide
        if (filtrados.length === 0) {
            catalogo.innerHTML = `
                <div class="mensaje-vacio">
                    <h3>✨ No hay productos para mostrar aquí</h3>
                    <p>Prueba seleccionando otra categoría o agrega productos desde el panel de administrador.</p>
                </div>
            `;
            return;
        }

        // Crear la tarjeta HTML por cada producto
        filtrados.forEach(prod => {
            const tarjeta = document.createElement('article');
            tarjeta.className = 'tarjeta-producto';
            
            // Imagen por defecto si el admin no subió foto
            const imagenSrc = prod.imagen || 'https://via.placeholder.com/300x200/FFD6E0/4A4A4A?text=Sin+Imagen';

            tarjeta.innerHTML = `
                <img src="${imagenSrc}" alt="${prod.nombre}">
                <div class="info-producto">
                    <div>
                        <span class="etiqueta-categoria">${prod.categoria}</span>
                        <h3>${prod.nombre}</h3>
                    </div>
                    <p class="precio">${formatearPrecio(prod.precio)}</p>
                </div>
            `;
            catalogo.appendChild(tarjeta);
        });
    }

    // Eventos para los botones de categoría
    botonesFiltro.forEach(boton => {
        boton.addEventListener('click', () => {
            botonesFiltro.forEach(b => b.classList.remove('activo'));
            boton.classList.add('activo');

            categoriaActual = boton.getAttribute('data-categoria');
            renderizarCatalogo();
        });
    });

    // Evento para el buscador en tiempo real
    inputBuscador.addEventListener('input', (e) => {
        textoBusqueda = e.target.value;
        renderizarCatalogo();
    });

    // Mostrar mensaje inicial mientras conecta con la nube
    catalogo.innerHTML = `
        <div class="mensaje-vacio">
            <h3>⏳ Cargando catálogo...</h3>
        </div>
    `;

    // Escuchar productos en tiempo real desde Firebase Firestore
    escucharProductos((productos) => {
        productosGlobales = productos;
        renderizarCatalogo();
    });
});