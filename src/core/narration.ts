/**
 * Guion de SINU-01: textos breves por estación y por panel. Los datos numéricos se derivan de riverData;
 * nada se presenta como medición real ni como alerta ambiental.
 */
import { OFFICIAL_CM, computeStats, fmtM, fmtVar, DAYS } from '../data/riverData';

const OFF = computeStats(OFFICIAL_CM);

export const STATION_INTRO: string[] = [
  'Estamos en la Base Sinú. Los datos del río son simulados. Primero, el diagnóstico: no tiene nota, solo me ayuda a saber cómo acompañarte.',
  'Taller de coordenadas. Ubica los siete puntos con día y nivel; los brazos robóticos ensamblarán el circuito según tus decisiones.',
  'Circuito de variaciones. Con el escáner analizarás cada tramo. Recuerda: variación es valor final menos valor inicial.',
  'Laboratorio hidrológico. Haz una predicción, modifica los depósitos y observa la gráfica. Es una simulación matemática, no un modelo físico del río.',
  'Sector de calibración. Cinco mecanismos esperan tu medición. Puedes pedir pistas cuando quieras.',
  'Observatorio del Sinú. Es hora de argumentar con datos: elige evidencias, explica con tus palabras y compara con tu punto de partida.',
];

export const WELCOME_BACK = 'Bienvenido de nuevo a la expedición. Te muestro el camino hacia tu siguiente objetivo.';

/** Explicaciones al abrir un panel: `full` la primera vez o si hay que reforzar; `short` si ya domina la habilidad. */
export const PANEL_INTRO: Record<string, { full: string; short: string }> = {
  s1_diag: {
    full: 'Cuatro retos cortos. Mueve, toca y elige: tu primera respuesta queda registrada antes de ver explicaciones, y no se califica.',
    short: 'Cuatro retos cortos de punto de partida.',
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
    full: 'Cada punto es un par: día en el eje horizontal y nivel en el eje vertical. Ubícalos y los brazos robóticos construirán el circuito.',
    short: 'Ubica cada par día–nivel.',
  },
  s3_scanner: {
    full: 'Elige un tramo y calcula su variación: valor final menos valor inicial. Si es positiva hay aumento; si es negativa, disminución.',
    short: 'Calcula final menos inicial.',
  },
  s3_rates: {
    full: 'La tasa media divide la variación entre los días transcurridos. La variación total y la tasa media no son lo mismo.',
    short: 'Divide la variación entre los días.',
  },
  s4_lab: {
    full: 'Haz una predicción, no importa si no estás seguro. Luego mueve los depósitos y comprueba qué pasa con la gráfica.',
    short: 'Predice y comprueba.',
  },
  s5_c1: { full: 'Ubica la baliza sobre el día de mayor nivel: el máximo se compara con todos los días.', short: 'Busca el máximo.' },
  s5_c2: { full: 'Baja el sensor hasta el día de menor nivel: el mínimo es el valor más bajo de todos.', short: 'Busca el mínimo.' },
  s5_c3: { full: 'Cambia la aguja de vía según el signo de la variación del tramo.', short: 'Mira el signo de la variación.' },
  s5_c4: { full: 'Calcula la diferencia entre dos días y ajusta el pistón a ese valor.', short: 'Calcula la diferencia.' },
  s5_c5: { full: 'Calibra el núcleo: el rango es máximo menos mínimo, y la variación neta es domingo menos lunes.', short: 'Rango y variación neta.' },
  s6_claim: {
    full: `Una afirmación dice que el río creció toda la semana porque el domingo superó al lunes. Compruébala con los datos: hubo ${OFF.dec} intervalos de disminución.`,
    short: 'Comprueba la afirmación con los datos.',
  },
  s6_explain: {
    full: 'Elige las evidencias que respaldan tu conclusión y escribe tu explicación con tus propias palabras. Nadie la califica automáticamente: tú la revisas con una guía y puedes entregarla a tu docente.',
    short: 'Elige evidencias y explica con tus palabras.',
  },
  s6_post: {
    full: 'Cuatro retos equivalentes a los del inicio, con otra semana simulada. Sirven para comparar tu punto de partida con lo que aprendiste.',
    short: 'Cuatro retos finales equivalentes a los iniciales.',
  },
  s6_report: { full: 'Este es tu informe: se calcula con lo que hiciste durante la sesión.', short: 'Este es tu informe.' },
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
