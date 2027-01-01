<?php
// «¿Cuál de estos tres te interesa más?»: cuenta cuántas veces sale y cuántas se elige cada escenario. GENERADO desde _tools/valorar.php: no editar en htdocs.
// POST {vistos: [a, b, c], elegido: a} suma un voto (pueden ser cuatro). GET devuelve la lista ordenada de los que ya han salido MINIMO veces.
// POST {pregunta: successor, respuesta: ok|a|b} suma una respuesta de comprensión; GET las devuelve en «comprension» (ok = bien entendido).
// No guarda quién contesta: ni nombre, ni IP, ni identificador. El fichero de totales empieza por «exit» para que no se pueda leer desde fuera.
// Las respuestas de la encuesta anterior (hasta el 21-12-2026) siguen en valoraciones-datos.php, sin tocar.
const ESCENARIOS = array('aligned', 'shield', 'computations', 'attention', 'machine-pain', 'solar', 'noosphere', 'replicas', 'time', 'analogue', 'past', 'emotions', 'water', 'rivals', 'allies', 'hell', 'replaced', 'unhappy', 'kinder', 'nobody', 'feel', 'secrets', 'mosquito', 'plateau', 'exam', 'coup', 'prophecy', 'parasite', 'question', 'train', 'genie', 'conquerors', 'fences', 'unseen', 'watcher', 'unsailed', 'toolbox', 'centaur', 'gentle', 'pause', 'chernobyl', 'owners', 'commons', 'shares', 'uhi', 'stage', 'bread', 'money', 'atoms', 'farm', 'whales', 'lamb', 'dog', 'piper', 'unheard', 'interpreter', 'matriarch', 'approve', 'police', 'electric', 'raised', 'midas', 'doctor', 'vats', 'emerged', 'wishes', 'billion', 'unsigned', 'previous', 'onevote', 'shift', 'noone', 'niebla', 'castaway', 'gardener', 'fiction', 'vacancy', 'mortgage', 'diploma', 'machina', 'handover', 'wallet', 'ark', 'drill', 'couple', 'afternoon', 'feud', 'peak', 'shop', 'balance', 'visitors', 'hammer', 'voice', 'foreign', 'unread', 'unsold', 'company', 'march', 'herd', 'gorilla', 'forest', 'pests', 'unfixable', 'whisper', 'fountain', 'attract', 'bliss', 'dacc', 'bunker', 'refuse', 'boycott', 'court', 'testtube', 'inflight');
const PREGUNTAS = array('successor', 'dignity');
const RESPUESTAS = array('ok', 'a', 'b');
const MINIMO = 30; // con menos apariciones no se enseñan resultados
const FICHERO = __DIR__ . '/interes-datos.php';
const FICHERO_QUIZ = __DIR__ . '/comprension-datos.php';
const CABECERA = "<?php exit; ?>\n";

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

function fin($codigo, $datos) {
    http_response_code($codigo);
    echo json_encode($datos);
    exit;
}
function leer($crudo) {
    if ($crudo === '' || $crudo === false) return array();
    $tot = json_decode(substr($crudo, strlen(CABECERA)), true);
    if (!is_array($tot)) fin(500, array('error' => 'file')); // dañado: no se pisa
    return $tot;
}
function abrir($ruta) {
    $f = @fopen($ruta, 'c+');
    if (!$f || !flock($f, LOCK_EX)) fin(500, array('error' => 'file'));
    return $f;
}
function guardar($f, $tot) {
    rewind($f);
    ftruncate($f, 0);
    fwrite($f, CABECERA . json_encode($tot));
    fflush($f);
    flock($f, LOCK_UN);
    fclose($f);
}
function porcentaje($x) {
    return (int) round(100 * $x[1] / $x[0]);
}

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $tot = leer(is_file(FICHERO) ? file_get_contents(FICHERO) : '');
    $lista = array();
    foreach (ESCENARIOS as $k) if (isset($tot[$k]) && $tot[$k][0] >= MINIMO) $lista[$k] = porcentaje($tot[$k]);
    arsort($lista);
    fin(200, array('orden' => (object) $lista, 'con_pocos_votos' => count(ESCENARIOS) - count($lista),
        'comprension' => (object) leer(is_file(FICHERO_QUIZ) ? file_get_contents(FICHERO_QUIZ) : '')));
}
if ($_SERVER['REQUEST_METHOD'] !== 'POST') fin(405, array('error' => 'method'));
// Solo desde esta misma web
$origen = isset($_SERVER['HTTP_ORIGIN']) ? parse_url($_SERVER['HTTP_ORIGIN'], PHP_URL_HOST) : '';
$aqui = preg_replace('/:\d+$/', '', isset($_SERVER['HTTP_HOST']) ? $_SERVER['HTTP_HOST'] : '');
if (!$origen || strcasecmp($origen, $aqui) !== 0) fin(403, array('error' => 'origin'));

$voto = json_decode((string) file_get_contents('php://input', false, null, 0, 1000), true);
if (is_array($voto) && isset($voto['pregunta'], $voto['respuesta'])) {
    if (!in_array($voto['pregunta'], PREGUNTAS, true) || !in_array($voto['respuesta'], RESPUESTAS, true)) fin(400, array('error' => 'data'));
    $f = abrir(FICHERO_QUIZ);
    $tot = leer(stream_get_contents($f));
    if (!isset($tot[$voto['pregunta']])) $tot[$voto['pregunta']] = array_fill_keys(RESPUESTAS, 0);
    $tot[$voto['pregunta']][$voto['respuesta']]++;
    guardar($f, $tot);
    fin(200, array('guardado' => true));
}
if (!is_array($voto) || !isset($voto['vistos'], $voto['elegido']) || !is_array($voto['vistos']) || !is_string($voto['elegido'])) fin(400, array('error' => 'data'));
$vistos = array_values(array_filter($voto['vistos'], 'is_string'));
$n = count($voto['vistos']); // grupos de tres, o de cuatro si el bloque acaba en cuatro
if ($n < 3 || $n > 4 || count(array_unique($vistos)) !== $n || array_diff($vistos, ESCENARIOS) || !in_array($voto['elegido'], $vistos, true)) fin(400, array('error' => 'data'));

$f = abrir(FICHERO);
$tot = leer(stream_get_contents($f));
$listos = true;
$por = array();
foreach ($vistos as $k) {
    if (!isset($tot[$k])) $tot[$k] = array(0, 0);
    $tot[$k][0]++;
    if ($k === $voto['elegido']) $tot[$k][1]++;
    if ($tot[$k][0] < MINIMO) $listos = false;
    $por[$k] = porcentaje($tot[$k]);
}
guardar($f, $tot);
fin(200, $listos ? array('porcentajes' => $por) : array('pocos' => true));
