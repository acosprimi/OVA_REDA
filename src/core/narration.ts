/**
 * Guion de SINU-01: textos breves por estación y por panel. Los datos numéricos se derivan de riverData;
 * nada se presenta como medición real ni como alerta ambiental.
 */
import { OFFICIAL_CM, computeStats, fmtM, fmtVar, DAYS } from '../data/riverData';

const OFF = computeStats(OFFICIAL_CM);

export const STATION_INTRO: string[] = [
  'Base Sinú. Los datos del río son simulados y tu misión es interpretarlos para un informe a la comunidad educativa. Primero, el diagnóstico: cinco retos sin nota ni ayudas; me dicen cómo acompañarte.',
  'Taller de coordenadas. Cada registro es una pareja día–nivel. Colócala con el cursor en la pizarra: los brazos robóticos ensamblan el riel donde tú lo decidas; si te equivocas, verás el error en el taller.',
  'Circuito de variaciones. Conduce la vagoneta del escáner por la maqueta, mira cómo cambia la altura, marca A y B y calcula diferencias y tasas medias.',
  'Laboratorio hidrológico. Predice, abre válvulas y gira reguladores en los depósitos, y comprueba qué pasa con la gráfica y el riel experimental. Es una simulación matemática, no un modelo físico del río.',
  'Sector de calibración. Cinco mecanismos distintos: un dron, una grúa, agujas ferroviarias, un pistón y dos reguladores. Cada uno reacciona a lo que haces. Puedes pedir pistas cuando quieras.',
  'Observatorio del Sinú. Es hora de argumentar con datos: elige evidencias, explica con tus palabras y compara con tu punto de partida.',
];

export const WELCOME_BACK = 'Bienvenido de nuevo a la expedición. Te muestro el camino hacia tu siguiente objetivo.';

/** Explicaciones al abrir un panel: `full` la primera vez o si hay que reforzar; `short` si ya domina la habilidad. */
export const PANEL_INTRO: Record<string, { full: string; short: string }> = {
  s1_diag: {
    full: 'Cinco retos cortos: comparar, ubicar, elegir un tramo, calcular una tasa y elegir una conclusión con evidencia. Tu primera respuesta queda registrada sin ayudas y no se te dirá si acertaste hasta el final. No se califica.',
    short: 'Cinco retos de punto de partida, sin ayudas.',
  },
  s1_sensor: {
    full: 'Para saber si el agua aumentó o disminuyó, compara dos registros: si el segundo es mayor, hubo aumento.',
    short: 'Compara dos registros.',
  },
  s1_ruler: {
    full: 'Lee la regla en metros. Cada marca pequeña vale una décima de metro.',
    short: 'Lee la regla con atención.',
  },
  s1_records: {
    full: 'Los registros se ordenan en el tiempo, de lunes a domingo. En la gráfica, la posición horizontal siempre es el día.',
    short: 'Ordena de lunes a domingo.',
  },
  s1_terminal: {
    full: 'Carga los siete registros en la terminal para abrir la salida ferroviaria.',
    short: 'Carga los siete registros.',
  },
  s2_console: {
    full: 'Cada punto es un par: el día va en el eje horizontal y el nivel, en metros, en el eje vertical. Mueve el cursor ámbar con las flechas o los botones y pulsa Colocar pieza: un brazo robótico llevará la pieza adonde decidiste.',
    short: 'Ubica cada par día–nivel.',
  },
  s3_scanner: {
    full: 'Haz que la vagoneta recorra un tramo con las flechas o el deslizador. Marca A y B para comparar alturas: diferencia es B menos A; si es positiva hay aumento, si es negativa, disminución.',
    short: 'Calcula final menos inicial.',
  },
  s3_rates: {
    full: 'La tasa media divide la variación entre los días transcurridos y se mide en metros por día. Mide con el escáner (marcas A y B) y compara con tu cálculo.',
    short: 'Divide la variación entre los días.',
  },
  s4_lab: {
    full: 'Haz una predicción; equivocarse es parte del método. Luego abre la válvula de entrada o el desagüe, o gira el regulador, y comprueba en los depósitos, la gráfica y el riel si tu predicción se cumple.',
    short: 'Predice y comprueba.',
  },
  s5_c1: { full: 'Pilota el dron con las flechas: izquierda y derecha cambian el día; arriba y abajo, la altura. Suelta la baliza sobre el punto más alto: el máximo se compara con los siete días.', short: 'Pilota el dron al máximo.' },
  s5_c2: { full: 'Opera la grúa: mueve el carro, baja el gancho y lee el contacto con el riel en cada día. Suelta el sensor en el punto más bajo: el mínimo es el menor de los siete valores.', short: 'Con la grúa, busca el mínimo.' },
  s5_c3: { full: 'Cada aguja corresponde a un tramo. Acciónala (en el panel o tocándola) y mira cómo el vagón de prueba sube o baja. Fija la vía en el mayor incremento: la variación positiva más grande.', short: 'Prueba las agujas; busca el mayor incremento.' },
  s5_c4: { full: 'Sube o baja el pistón hidráulico: el extremo del puente se mueve con él. Llévalo al nivel del domingo, deja rodar la bola de prueba y describe el tramo: si baja, es una disminución y su variación es negativa.', short: 'Ajusta el pistón; interpreta la disminución.' },
  s5_c5: { full: 'Mueve el regulador A hasta el nivel máximo y el B hasta el mínimo: dos planos de luz cruzan la maqueta. La columna entre ellos es el rango: máximo menos mínimo.', short: 'A en el máximo, B en el mínimo; calcula el rango.' },
  s6_claim: {
    full: `Una afirmación dice que el río creció toda la semana porque el domingo superó al lunes. Compruébala con los datos: hubo ${OFF.dec} intervalos de disminución.`,
    short: 'Comprueba la afirmación con los datos.',
  },
  s6_explain: {
    full: 'Elige las evidencias que respaldan tu conclusión y escribe tu explicación con tus propias palabras. Nadie la califica automáticamente: tú la revisas con una guía y puedes entregarla a tu docente.',
    short: 'Elige evidencias y explica con tus palabras.',
  },
  s6_post: {
    full: 'Cinco retos equivalentes a los del inicio, con otra semana simulada y sin ayudas. Sirven para comparar tu punto de partida con lo que aprendiste.',
    short: 'Cinco retos finales equivalentes a los iniciales.',
  },
  s6_report: { full: 'Este es tu informe: se calcula con lo que hiciste durante la sesión.', short: 'Este es tu informe.' },
  s7: {
    full: 'Centro de modelación matemática: cinco desafíos progresivos sobre funciones constantes, lineales, por tramos, cuadráticas y modelación con errores. Cada desafío empieza con una predicción tuya; luego experimentas, explicas y aplicas. Es profundización formativa: no modifica tu evaluación principal.',
    short: 'Cinco desafíos de modelación, con predicción y experimento.',
  },
};

export const dataLine = () =>
  `El máximo fue de ${fmtM(OFF.max)} el ${DAYS[OFF.maxIdx[0]].toLowerCase()} y el mínimo de ${fmtM(OFF.min)} el ${DAYS[OFF.minIdx[0]].toLowerCase()}; la variación neta fue ${fmtVar(OFF.net)}.`;

/* ---------------- Tutorial interactivo ---------------- */
export interface TutStep {
  id: string;
  title: string;
  kb: string;
  touch: string;
  say: string;
  /** solo se muestra si la estación 1 está completa */
  needsComplete?: boolean;
}
export const TUTORIAL: TutStep[] = [
  { id: 'move', title: 'Caminar', kb: 'Camina con WASD o las flechas.', touch: 'Mueve el joystick de la izquierda para caminar.', say: 'Empecemos por lo básico: camina un poco.' },
  { id: 'run', title: 'Correr', kb: 'Mantén Shift mientras caminas para correr.', touch: 'Activa «Correr» y muévete con el joystick.', say: 'Si tienes prisa, también puedes correr.' },
  { id: 'look', title: 'Orientar la cámara', kb: 'Arrastra el ratón sobre la escena para mirar alrededor.', touch: 'Desliza el dedo sobre la escena para mirar alrededor.', say: 'Ahora mira a tu alrededor moviendo la cámara.' },
  { id: 'cam', title: 'Primera y tercera persona', kb: 'Pulsa C para cambiar entre primera y tercera persona.', touch: 'Toca el botón «Cám.» para cambiar de cámara.', say: 'Prueba cambiar entre primera y tercera persona.' },
  { id: 'route', title: 'Seguir la ruta luminosa', kb: 'Sigue la línea cian del suelo hasta la terminal de diagnóstico. Pulsa R para verla otra vez.', touch: 'Sigue la línea cian del suelo hasta la terminal de diagnóstico. El botón «Camino» la muestra otra vez.', say: 'La línea luminosa te lleva a la terminal de diagnóstico. Yo me adelanto para señalarte el camino.' },
  { id: 'use', title: 'Usar un instrumento', kb: 'Acércate a la terminal y pulsa E para usarla.', touch: 'Acércate a la terminal y toca «Usar».', say: 'Cuando aparezca el aviso, usa el instrumento.' },
  { id: 'journal', title: 'Diario científico', kb: 'Abre el diario con J o con el botón del libro.', touch: 'Toca el botón del libro para abrir el diario.', say: 'Tus descubrimientos se guardan en el diario científico. Ábrelo.' },
  { id: 'board', title: 'Vagoneta', kb: 'Termina la estación, acércate a la vagoneta y pulsa F para subir.', touch: 'Acércate a la vagoneta y toca «Subir».', say: 'La salida está abierta. Sube a la vagoneta.', needsComplete: true },
  { id: 'drive', title: 'Acelerar y frenar', kb: 'Mantén W para acelerar y S para frenar.', touch: 'Mantén «Acelerar» y luego «Frenar».', say: 'Acelera con suavidad y frena antes de llegar a la estación.', needsComplete: true },
];
