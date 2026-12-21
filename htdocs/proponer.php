<?php
// Recibe las propuestas de escenarios del formulario. GENERADO desde _tools/proponer.php: no editar en htdocs.
// Cada propuesta se guarda en una línea de propuestas-datos.php (solo existe en el servidor: NO BORRARLO) y además se avisa por correo.
// El fichero empieza por «exit» para que no se pueda leer desde fuera: se descarga por FTP. No se guarda la dirección IP.
const BUZON = 'contact@enrichingscenarios.org';
const FICHERO = __DIR__ . '/propuestas-datos.php';
const CABECERA = "<?php exit; ?>\n";
const MAXIMO_AL_DIA = 100; // freno contra envíos automáticos
const CAMPOS = array('titulo' => 150, 'que' => 6000, 'senales' => 3000, 'oportunidad' => 3000, 'autores' => 2000, 'nombre' => 150, 'correo' => 200);

$json = isset($_SERVER['HTTP_ACCEPT']) && strpos($_SERVER['HTTP_ACCEPT'], 'application/json') !== false;
$es = isset($_POST['idioma']) && $_POST['idioma'] === 'es';
header('Cache-Control: no-store');

function fin($codigo, $clave) {
    global $json, $es;
    http_response_code($codigo);
    if ($json) {
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode(array('ok' => $codigo === 200, 'motivo' => $clave));
        exit;
    }
    // Sin JavaScript: una página mínima
    $textos = $es ? array('ok' => 'Gracias. Hemos recibido tu escenario.', 'mal' => 'No se ha podido enviar. Lo que has escrito sigue aquí: prueba otra vez o escríbenos por correo.') : array('ok' => 'Thank you. We have received your scenario.', 'mal' => 'It could not be sent. What you have written is still here: try again or write to us by email.');
    header('Content-Type: text/html; charset=utf-8');
    echo '<!doctype html><html lang="' . ($es ? 'es' : 'en') . '"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Enriching Scenarios</title><link rel="stylesheet" href="assets/site.css"><main class="wrap"><section><p>'
        . $textos[$codigo === 200 ? 'ok' : 'mal'] . '</p><p><a href="' . ($es ? 'es/' : './') . '">Enriching Scenarios</a></p></section></main></html>';
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') fin(405, 'metodo');
// Solo desde esta misma web
$origen = isset($_SERVER['HTTP_ORIGIN']) ? parse_url($_SERVER['HTTP_ORIGIN'], PHP_URL_HOST) : '';
$aqui = preg_replace('/:\d+$/', '', isset($_SERVER['HTTP_HOST']) ? $_SERVER['HTTP_HOST'] : '');
if (!$origen || strcasecmp($origen, $aqui) !== 0) fin(403, 'origen');
// Casilla que las personas no ven: si viene rellena, es un programa. Se le contesta que sí y no se guarda.
if (!empty($_POST['web'])) fin(200, 'ok');

$p = array('fecha' => gmdate('Y-m-d H:i'), 'idioma' => $es ? 'es' : 'en');
foreach (CAMPOS as $k => $max) {
    $v = isset($_POST[$k]) && is_string($_POST[$k]) ? trim($_POST[$k]) : '';
    if (!preg_match('//u', $v)) fin(400, 'datos'); // no es UTF-8
    if (strlen($v) > $max * 4 || preg_match_all('/./us', $v) > $max) fin(400, 'largo');
    if (in_array($k, array('titulo', 'nombre', 'correo'), true)) $v = preg_replace('/\s+/u', ' ', $v); // una sola línea
    $p[$k] = $v;
}
if ($p['titulo'] === '' || $p['que'] === '') fin(400, 'faltan');
if ($p['correo'] !== '' && !filter_var($p['correo'], FILTER_VALIDATE_EMAIL)) fin(400, 'correo');

$f = @fopen(FICHERO, 'c+');
if (!$f || !flock($f, LOCK_EX)) fin(500, 'fichero');
$antes = stream_get_contents($f);
if (substr_count($antes, '{"fecha":"' . substr($p['fecha'], 0, 10)) >= MAXIMO_AL_DIA) fin(503, 'muchas');
fseek($f, 0, SEEK_END);
$linea = ($antes === '' ? CABECERA : '') . json_encode($p, JSON_UNESCAPED_UNICODE | JSON_HEX_TAG) . "\n";
if (fwrite($f, $linea) !== strlen($linea)) fin(500, 'fichero');
fflush($f);
flock($f, LOCK_UN);
fclose($f);

// El aviso es un extra: si el correo falla, la propuesta ya está guardada
$cuerpo = '';
foreach ($p as $k => $v) $cuerpo .= strtoupper($k) . ":\n" . ($v === '' ? '-' : $v) . "\n\n";
$cab = 'From: Enriching Scenarios <' . BUZON . ">\r\nContent-Type: text/plain; charset=utf-8\r\nContent-Transfer-Encoding: base64";
if ($p['correo'] !== '') $cab .= "\r\nReply-To: " . $p['correo'];
@mail(BUZON, '=?UTF-8?B?' . base64_encode('Escenario: ' . $p['titulo']) . '?=', chunk_split(base64_encode($cuerpo)), $cab);
fin(200, 'ok');
