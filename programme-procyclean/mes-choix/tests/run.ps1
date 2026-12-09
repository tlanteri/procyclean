param(
  [string]$Browser = 'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe',
  [string]$TestDirectory = $PSScriptRoot
)
$ErrorActionPreference = 'Stop'
if (!(Test-Path -LiteralPath $Browser)) { throw 'Edge est introuvable. Fournissez -Browser avec son chemin.' }
foreach ($test in @('index.html', 'solo.test.html', 'collaborative.test.html')) {
  $id = [guid]::NewGuid().ToString('N')
  $profile = Join-Path $env:TEMP ('procyclean-test-' + $id)
  $outputPath = Join-Path $env:TEMP ('procyclean-test-' + $id + '.html')
  $errorPath = Join-Path $env:TEMP ('procyclean-test-' + $id + '.log')
  $uri = ([Uri](Join-Path $TestDirectory $test)).AbsoluteUri
  $arguments = @('--headless=new', '--disable-gpu', '--no-first-run',
    '--allow-file-access-from-files', '--virtual-time-budget=30000',
    ('"--user-data-dir=' + $profile + '"'), '--dump-dom', ('"' + $uri + '"'))
  $process = Start-Process -FilePath $Browser -ArgumentList $arguments -WindowStyle Hidden -PassThru -RedirectStandardOutput $outputPath -RedirectStandardError $errorPath
  if (!$process.WaitForExit(25000)) { $process.Kill(); throw "Temps dépassé : $test" }
  $html = Get-Content -Raw -Encoding utf8 -LiteralPath $outputPath
  $result = [regex]::Match($html, '(?s)<pre id="result">(.*?)</pre>').Groups[1].Value
  Write-Output "$test : $result"
  if (!$result.StartsWith('PASS ')) { throw "Échec : $test. Diagnostic : $errorPath" }
}
