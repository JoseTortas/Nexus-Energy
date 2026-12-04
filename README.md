# Nexus Energy

**Simulador fotovoltaico para dimensionamiento y evaluación económica.**

Nexus Energy convierte un inventario de cargas en una propuesta que se puede revisar con el responsable de un inmueble. Permite estimar cuánta energía aportaría un arreglo solar, qué cargas podría sostener la batería durante un corte y en cuánto tiempo se recuperaría la inversión bajo una tarifa determinada. Cada propuesta conserva en PDF el escenario que dio origen a sus cifras.

![Vista aérea de un arreglo fotovoltaico](assets/solar.webp)

## Evaluar un espacio

Abre `index.html` en el navegador. El caso de un aula escolar ya está cargado y todos los cálculos se ejecutan en el dispositivo.

1. **Describe la demanda.** En *Consumo*, captura cantidad, potencia, horas de servicio y porcentaje de uso por equipo. La demanda simultánea suma la potencia nominal de las cargas activas. El consumo diario incorpora además su tiempo efectivo de operación.
2. **Dimensiona la generación.** Elige el mes, las horas solares pico (HSP) y el rendimiento global. Distribuye los módulos en cadenas y revisa la tensión y corriente en cada entrada de seguimiento del punto de máxima potencia (MPPT). La gráfica anual muestra en qué meses la generación estimada alcanza el consumo de un día de uso.
3. **Define qué debe seguir encendido.** En *Baterías*, ajusta la carga de respaldo y la autonomía deseada. Esta decisión puede diferir del inventario completo: en el caso del aula, el aire acondicionado cuenta para el consumo y queda fuera del respaldo.
4. **Cotiza y compara.** Captura la tarifa en MXN/kWh, revisa precios y costos de instalación, y compara escenarios. En *Propuesta*, usa **Vista previa** o **Imprimir / Guardar PDF** para conservar los resultados antes de cambiar los parámetros.

## Caso de referencia · Aula escolar

La climatización domina el balance. El caso atribuye al Mitsubishi MGPLZ-100VEA una potencia eléctrica de 2.79 kW durante 13.5 horas de servicio, con una carga equivalente del 70 %. Eso representa **26.37 de los 33.69 kWh** que consume el aula por día de uso. Una medición del consumo atribuible al salón es especialmente importante si varios espacios comparten la unidad exterior.

| Decisión | Configuración de referencia | Resultado |
|---|---|---|
| Generación | 16 módulos LONGi LR772HVH645M de 645 Wp | 10.32 kWp instalados |
| Conversión | Hoymiles HYS9.6LVUSG1 de 9.6 kVA. Una cadena de ocho módulos por MPPT | 355.68 V y 14.51 A de operación por entrada |
| Respaldo | Una batería RES20010K de 51.2 V y 200 Ah. Descarga admisible del 80 % y eficiencia del 90 % | 7.37 kWh útiles, equivalentes a 4.23 h con una carga de 1.741 kW |
| Inversión | Equipos por $150,823.30 e instalación estimada en $47,263.52 | **$198,086.82 MXN** |

**Cómo interpretar diciembre.** Con 4 HSP y un rendimiento global del 80 %, el arreglo genera `10.32 × 4 × 0.80 = 33.024 kWh/día`. Frente a 33.6895 kWh de consumo, el déficit diario estimado es **0.67 kWh**. El diseño contempla apoyo de la red. Aun en meses con excedente diario, el horario de generación influye en cuánta energía puede aprovechar el aula.

**Cómo interpretar el retorno.** El modelo reparte los días de uso entre los doce meses. Para cada mes toma el menor valor entre generación y consumo diarios, aplica el porcentaje de aprovechamiento y suma la energía de red evitada. Con 200 días de uso, 75 % de aprovechamiento y $3.50 MXN/kWh, el resultado es **$17,657.31 MXN de ahorro anual y 11.22 años de recuperación simple**. Como prueba reproducible, cambia únicamente la tarifa a $4.00 MXN/kWh: la recuperación pasa a **9.82 años**. Quedan fuera del cálculo los cargos por demanda, la venta de excedentes, la degradación y las reposiciones.

## Alcance de la propuesta

- **Recurso solar.** El perfil mensual inicial de HSP es ilustrativo. Para analizar un inmueble, sustituye el valor del mes en estudio por el recurso del sitio. El laboratorio representa el recorrido solar del día 15 en hora solar local. Las sombras ilustran la geometría sobre el plano y el cálculo energético utiliza las HSP y el rendimiento introducidos.
- **Validación eléctrica.** El caso supone un tablero de 120/240 V y una temperatura mínima de diseño de −10 °C. Con el coeficiente térmico del módulo, la tensión de circuito abierto en frío es de 460.53 V por cadena frente a un límite de 550 V del inversor. Antes de cerrar una propuesta de instalación, corresponde verificar el tablero, la temperatura de diseño, el reparto por fase, el factor de potencia y las corrientes de arranque.
- **Datos comerciales.** El catálogo reúne 65 registros de Syscom México. Los selectores distinguen equipos simulables de referencias para consulta y enlazan la ficha de cada modelo. Los precios y existencias corresponden a la fecha indicada en cada registro. La cotización base incorpora 64 precios de venta con un incremento del 25 % sobre costo. El EPEVER ELD10KGG2 queda por cotizar. Confirma vigencia, disponibilidad e IVA al emitir una cotización.

## Ejecutar, publicar y mantener

El sitio utiliza HTML, CSS y JavaScript, con imágenes y catálogo incluidos en el repositorio. Para probar la copia distribuida, extrae el ZIP y abre `index.html`. Para servirla en GitHub Pages, coloca su contenido en la raíz del repositorio, conserva `.nojekyll` y selecciona la rama y la carpeta raíz en **Settings → Pages**. Verifica la URL pública en una sesión privada y desde otro dispositivo. Una prueba completa consiste en editar una carga, consultar un equipo y cotejar el escenario con el PDF generado desde esa misma URL.

| Para actualizar… | Archivo |
|---|---|
| Inventario, parámetros iniciales, perfiles eléctricos y ecuaciones | [modelo.js](modelo.js) |
| Precios, existencias, proveedor, enlace y fecha de consulta | [catalogo.js](catalogo.js) |
| Perfil mensual y posición solar | [solar.js](solar.js) |
| Vista del laboratorio y sombras | [movimiento.js](movimiento.js) |
| Selección de modelos, presupuesto y reporte | [app.js](app.js) |
| Contenido, navegación, estilos y recursos de marca | [index.html](index.html), [studio.js](studio.js), [styles.css](styles.css), [studio.css](studio.css) y [assets](assets/) |

Al incorporar un equipo, registra primero el modelo comercial y su fuente. Para habilitarlo en el simulador, incorpora también sus parámetros eléctricos documentados y comprueba una combinación representativa. Al actualizar precios, registra la fecha y conserva un valor nulo si falta cotización. Las ediciones hechas en el navegador se aplican a la sesión.

**Responsable del desarrollo:** José Alberto Castro Valenzuela · TE1020, Análisis de Circuitos Eléctricos · Tecnológico de Monterrey.
