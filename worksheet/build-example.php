<?php
/**
 * Builds the BFR worksheet from bfr-questions.json.
 *   composer require dompdf/dompdf:^3.1
 *   php build-example.php vendor/autoload.php
 */
require $argv[1] ?? __DIR__ . '/vendor/autoload.php';
require __DIR__ . '/worksheet-template.php';

$course = json_decode(file_get_contents(__DIR__ . '/bfr-questions.json'), true);

$options = new Dompdf\Options();
$options->setChroot(__DIR__);
$dompdf = new Dompdf\Dompdf($options);
$dompdf->setBasePath(__DIR__);
$dompdf->loadHtml(worksheet_html($course['title'], $course['questions'], 2027), 'UTF-8');
$dompdf->setPaper('letter');
worksheet_make_fillable($dompdf);
$dompdf->render();
file_put_contents(__DIR__ . '/flex-bfr-worksheet.pdf', $dompdf->output());
echo $dompdf->getCanvas()->get_page_count(), " pages\n";
