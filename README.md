# Nexus Energy · Simulador fotovoltaico

Aplicación estática para la situación problema de TE1020, grupo 302. Incluye el caso del aula, 65 registros comerciales de Syscom y un reporte que se genera con los datos activos. El navegador realiza todos los cálculos.

## Abrir y publicar

1. Extrae el ZIP y abre `index.html` para probarlo.
2. Sube el **contenido** de este paquete a la raíz de tu repositorio de GitHub. Conserva `assets/` y `.nojekyll`.
3. En **Settings → Pages**, activa **Deploy from a branch**, elige tu rama principal y **/ (root)**.
4. Abre la URL que muestra GitHub Pages en incógnito y desde otro dispositivo. Prueba cambiar una carga, buscar un modelo y generar el reporte.
5. En Canvas, proporciona el nombre **Nexus Energy**, la URL de GitHub Pages y el enlace al repositorio en el formato indicado por la consigna.

## Capturar precios

- La web precarga 64 precios de venta de la tabla compartida para TE1020. Sus cifras aplican un incremento del 25 % sobre el costo. El EPEVER ELD10KGG2 quedó por cotizar. Para completar la inversión y recuperación en **Evaluación económica**, captura el costo adicional de instalación y la tarifa del inmueble. Las ediciones de precios durante la visita se conservan al cambiar de modelo y se reinician al recargar.
- Para que el precio aparezca en todas las visitas, abre `catalogo.js`, localiza el SKU en `modelo` y cambia `"precioMXN": null` por el importe numérico, sin comas ni símbolo de moneda. Actualiza `fechaConsulta` y `estadoPrecio` si corresponde. Guarda y sube el archivo actualizado. Deja `null` cuando falte una cotización.
- **Imprimir / Guardar PDF** abre la ventana de impresión con la propuesta ya generada. Selecciona **Guardar como PDF**. Puedes capturar el nombre y la matrícula en la sección Propuesta para esa copia. El nombre y la matrícula del responsable están precargados en el HTML y son editables para cada copia.

## Comprobación del caso inicial

- Inventario estimado: **33.6895 kWh/día** y **4.531 kW** simultáneos a potencia nominal. Se modela el Mitsubishi MGPLZ-100VEA con 2.79 kW nominales en frío, 13.5 horas de servicio y 70 % de carga equivalente, para **26.3655 kWh/día**. Confirma que el cassette esté conectado a la unidad exterior PUZ-SM100VKA. Si comparte otra unidad, sustituye el supuesto por la energía atribuible al aula.
- Módulos: **16 × 645 W = 10.32 kWp**. Diciembre se carga con **4 HSP/día** ilustrativas. Con 80 % de rendimiento, el día de referencia arroja **33.02 kWh**. Cambia el mes, la latitud y la hora en el Laboratorio solar. La geometría visual se calcula para el día 15 y la sombra representa la dirección y longitud sobre un plano. El modelo de energía usa las HSP editables, sin simulación de pérdidas por sombra.
- Se conectan ocho módulos por cadena y una cadena a cada entrada MPPT. A valores nominales, **355.68 V de operación**, **430.4 V en circuito abierto** y **14.51 A de operación por MPPT**. Confirma Voc con temperatura fría del sitio.
- Inversor: Hoymiles HYS9.6LVUSG1, con 14.4 kWp de entrada FV, dos MPPT de 125–500 V, 32 A de operación y 40 A de cortocircuito por MPPT. El máximo absoluto de entrada es 550 V. Confirma en sitio el Voc corregido por frío y la tensión del tablero. La ficha del fabricante indica respaldo 120/240 V.
- Banco: una Ritar RES20010K de **51.2 V y 200 Ah**, con **10.24 kWh nominales calculados**, **7.3728 kWh útiles estimados** y **4.23 horas** a la carga inicial de respaldo de **1.741 kW**. Syscom indica compatibilidad con la línea Hoymiles HYS. El respaldo inicial excluye el aire compartido.
- Los equipos principales suman **$150,823.30 MXN** al precio de venta de referencia. El montaje y las protecciones se cotizan tras verificar la estructura y la instalación. Confirma IVA y vigencia con el proveedor.
- El ahorro anual usa los doce valores de HSP ilustrativos definidos en `solar.js`, con los días de uso repartidos proporcionalmente por mes. Editar HSP sustituye el valor del mes activo para el cálculo actual. Con 200 días de uso, 75 % de aprovechamiento y $3.50 MXN/kWh supuestos, la inversión es **$198,086.82 MXN**, el ahorro es **$17,657.31 MXN/año** y la recuperación simple es **11.22 años**.
- El escenario eléctrico supone tablero de **120/240 V** y temperatura mínima de **−10 °C**, ambos editables. El coeficiente de Voc de **−0.20 %/°C** arroja **460.53 V por cadena** frente a un máximo de 550 V. Confirma el tablero y la temperatura de diseño para una instalación real.

## Archivos

- `index.html`, `styles.css` y `app.js` contienen la interfaz y el reporte.
- `modelo.js` calcula cargas, producción, validaciones, autonomía y presupuesto.
- `catalogo.js` incluye una copia local de los datos del catálogo de cotización.
- `assets/` contiene la imagen ilustrativa y los recursos de marca.
