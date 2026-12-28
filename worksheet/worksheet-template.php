<?php
/**
 * Course worksheet, styled to match the course PDFs. Written for dompdf 3.1.
 *
 * worksheet_html($title, $questions, $year) returns the HTML to hand to dompdf.
 *   $title      Course title, plain text.
 *   $questions  List of ['question' => string, 'options' => [string, ...]], plain text, in order.
 *
 * worksheet_make_fillable($dompdf) turns the answer circles into radio buttons, so the
 * PDF can be filled in on screen. Call it before $dompdf->render().
 *
 * Keep fonts/ and img/ beside this file, and call $options->setChroot(__DIR__)
 * for this folder so dompdf may read them.
 */
function worksheet_html(string $title, array $questions, ?int $year = null): string
{
    $e = fn($s) => htmlspecialchars((string) $s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    $year = $year ?? max(2027, (int) date('Y'));
    // Long course titles step down in size so the header stays compact.
    $len = mb_strlen($title);
    $size = $len > 90 ? 22 : ($len > 60 ? 26 : 31);
    ob_start(); ?>
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title><?= $e($title) ?> | Course worksheet</title>
<style>
@font-face { font-family: 'Bric Display'; font-weight: 800; src: url('fonts/BricDisplay-800.ttf') format('truetype'); }
@font-face { font-family: 'Bric Text'; font-weight: 700; src: url('fonts/BricText-700.ttf') format('truetype'); }
@font-face { font-family: 'Source Sans 3'; font-weight: 400; src: url('fonts/SourceSans3-400.ttf') format('truetype'); }
@font-face { font-family: 'Source Sans 3'; font-weight: 700; src: url('fonts/SourceSans3-700.ttf') format('truetype'); }

@page { size: 8.5in 11in; margin: 0.6in 0.85in 0.75in; }
body { margin: 0; font-family: 'Source Sans 3', sans-serif; font-size: 10.5pt; line-height: 1; color: #1A1714; }
table { border-collapse: collapse; width: 100%; }
td { padding: 0; vertical-align: top; }

/* Repeats on every page */
.footer { position: fixed; left: 0; right: 0; bottom: -0.45in; height: 0.25in; font-size: 8pt; color: #6B6259; }
.footer .page { text-align: right; font-family: 'Bric Text'; font-weight: 700; font-size: 10pt; color: #1A1714; }
.footer .page:after { content: counter(page); }

/* Dark band with an orange edge, full bleed on page 1. The logo's white text needs the dark ground. */
.masthead { background: #1A1714; color: #FFFDF9; border-bottom: 0.1in solid #F8971C; margin: -0.6in -0.85in 0.3in; padding: 0.45in 0.85in 0.36in; }
.masthead img { width: 1.6in; }
.masthead h1 { margin: 0.26in 0 0; font-family: 'Bric Display'; font-weight: 800; line-height: 0.78; letter-spacing: -0.03em; }
.masthead p { margin: 0.12in 0 0; color: #F8971C; font-family: 'Bric Text'; font-weight: 700; font-size: 13pt; line-height: 1; }

.q { page-break-inside: avoid; border-top: 1.5pt solid #1A1714; padding: 0.08in 0 0.12in; }
.q .no { width: 0.6in; font-family: 'Bric Display'; font-weight: 800; font-size: 21pt; line-height: 0.9; letter-spacing: -0.03em; color: #E2740B; }
.q h2 { margin: 0 0 0.05in; font-family: 'Bric Text'; font-weight: 700; font-size: 11pt; line-height: 0.98; }
.q .key { width: 0.29in; padding: 0.036in 0 0; }
.q .key span { display: block; width: 11.6pt; height: 11.6pt; border: 0.8pt solid #A35200; border-radius: 6.6pt; text-align: center; font-weight: 700; font-size: 8pt; line-height: 6.6pt; color: #A35200; }
.q .opt { padding: 0.012in 0 0.02in; }

.end { page-break-inside: avoid; border-top: 1.5pt solid #1A1714; padding-top: 0.12in; font-size: 9pt; color: #6B6259; }
.end a { color: #1A1714; font-weight: 700; text-decoration: none; }
.end .site { text-align: right; }
</style>
</head>
<body>
<div class="footer"><table><tr><td><?= $e($title) ?></td><td class="page"></td></tr></table></div>

<div class="masthead">
  <img src="img/logo-white.svg" alt="Flex CEUs">
  <h1 style="font-size: <?= $size ?>pt"><?= $e($title) ?></h1>
  <p>Course worksheet</p>
</div>

<?php foreach (array_values($questions) as $i => $q): ?>
<div class="q"><table><tr>
  <td class="no"><?= $i + 1 ?></td>
  <td>
    <h2><?= $e($q['question']) ?></h2>
    <table>
<?php foreach (array_values($q['options']) as $k => $opt): ?>
      <tr><td class="key"><span data-question="<?= $i + 1 ?>" data-label="<?= $e($q['question']) ?>"><?= chr(65 + $k) ?></span></td><td class="opt"><?= $e($opt) ?></td></tr>
<?php endforeach; ?>
    </table>
  </td>
</tr></table></div>
<?php endforeach; ?>

<div class="end"><table><tr>
  <td>Copyright © <?= $year ?> Flex Therapist CEUs</td>
  <td class="site">Visit us at <a href="https://www.flextherapistceus.com">https://www.flextherapistceus.com</a></td>
</tr></table></div>
</body>
</html>
<?php
    return ob_get_clean();
}

/**
 * Makes each answer circle a real PDF radio button, one choice per question.
 *
 * dompdf has no radio inputs of its own, so this writes the form objects straight into
 * its bundled Cpdf backend while the circles are drawn. Tested with dompdf 3.1.6; test
 * again after a dompdf upgrade. Not for use with password-protected output.
 */
function worksheet_make_fillable(Dompdf\Dompdf $dompdf): void
{
    $groups = []; // question number => object id of its radio group
    $discs = [];  // letter => object id of its "selected" drawing
    $empty = null;

    $addButton = function ($frame, $canvas, $fontMetrics) use (&$groups, &$discs, &$empty) {
        $node = $frame->get_node();
        if (!$node instanceof DOMElement || !$node->hasAttribute('data-question')) {
            return;
        }
        if (!$canvas instanceof Dompdf\Adapter\CPDF) {
            return; // Other backends still print the plain circles.
        }

        $pdf = $canvas->get_cpdf();
        $number = $node->getAttribute('data-question');
        $letter = trim($node->textContent);
        ['x' => $x, 'y' => $y, 'w' => $w, 'h' => $h] = $frame->get_border_box();
        $bottom = $canvas->get_height() - $y - $h;
        $text = fn($s) => '<FEFF' . strtoupper(bin2hex(mb_convert_encoding($s, 'UTF-16BE', 'UTF-8'))) . '>';

        if (!isset($pdf->acroFormId)) {
            $pdf->addForm();
        }

        // Drawings: nothing when unselected, a solid disc with a white letter when selected.
        if ($empty === null) {
            $empty = $pdf->addXObject('Form', 0, 0, $w, $h);
        }
        if (!isset($discs[$letter])) {
            $size = 8;
            $font = $fontMetrics->getFont('Source Sans 3', 'bold');
            $pdf->selectFont($font);
            $fontNum = $pdf->currentFontNum;
            $discs[$letter] = $pdf->addXObject('Form', 0, 0, $w, $h);
            foreach ($pdf->objects[$pdf->currentNode]['info']['fonts'] as $f) {
                if ($f['fontNum'] == $fontNum) {
                    $pdf->setXObjectResource($discs[$letter], 'font', $f);
                }
            }
            $r = $w / 2;
            $c = $r * 0.5523;
            $pdf->objects[$discs[$letter]]['c'] = sprintf(
                'q 0.639 0.322 0 rg %1$.3F 0 m %2$.3F 0 %3$.3F %4$.3F %3$.3F %1$.3F c '
                . '%3$.3F %2$.3F %2$.3F %3$.3F %1$.3F %3$.3F c %4$.3F %3$.3F 0 %2$.3F 0 %1$.3F c '
                . '0 %4$.3F %4$.3F 0 %1$.3F 0 c f Q ',
                $r, $r + $c, $w, $r - $c
            ) . sprintf(
                'BT 1 1 1 rg /F%d %.1F Tf %.3F %.3F Td <%s> Tj ET',
                $fontNum, $size,
                ($w - $fontMetrics->getTextWidth($letter, $font, $size)) / 2,
                $h / 2 - $size * 0.33,
                bin2hex(mb_convert_encoding($letter, 'UTF-16BE', 'UTF-8'))
            );
        }

        // One radio group per question. The 'acroform' type is only used to write a plain dictionary.
        if (!isset($groups[$number])) {
            $groups[$number] = ++$pdf->numObj;
            $pdf->objects[$groups[$number]] = ['t' => 'acroform', 'info' => [
                'FT' => '/Btn',
                'Ff' => 1 << 15, // Radio: choosing one answer clears the others.
                'T' => $text("Question $number"),
                'TU' => $text("Question $number: " . $node->getAttribute('data-label')),
                'V' => '/Off',
                'Kids' => '[]',
            ]];
            $pdf->objects[$pdf->acroFormId]['info']['Fields'][] = $groups[$number];
        }

        $button = ++$pdf->numObj;
        $pdf->objects[$button] = ['t' => 'field', 'info' => [
            'pageid' => $pdf->currentPage,
            'rect' => [$x, $bottom, $x + $w, $bottom + $h],
            'F' => 4, // Printed along with the page.
            'Parent' => "{$groups[$number]} 0 R",
            'AS' => '/Off',
            'AP' => "<< /N << /$letter {$discs[$letter]} 0 R /Off $empty 0 R >> >>",
            'MK' => '<< /CA (l) >>',
        ]];
        $pdf->objects[$pdf->currentPage]['info']['annot'][] = $button;
        $kids = &$pdf->objects[$groups[$number]]['info']['Kids'];
        $kids = substr($kids, 0, -1) . "$button 0 R ]";
    };

    $dompdf->setCallbacks([['event' => 'end_frame', 'f' => $addButton]]);
}
