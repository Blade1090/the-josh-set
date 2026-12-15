# Operation Perfect Shelf overnight campaign: OCR every PNG in <dir> with the built-in Windows OCR engine (Windows.Media.Ocr).
# Used to catch small "ART NOT FINAL", "PROVISIONAL", "RATING PENDING", "SAMPLE" or watermark text. Reads only; writes <out> JSON {basename: text}.
# Usage: powershell -File tools/perfect-shelf-ocr.ps1 <dir> <out.json>
param([string]$dir,[string]$out)
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null=[Windows.Storage.StorageFile,Windows.Storage,ContentType=WindowsRuntime]
$null=[Windows.Media.Ocr.OcrEngine,Windows.Foundation,ContentType=WindowsRuntime]
$null=[Windows.Graphics.Imaging.BitmapDecoder,Windows.Graphics,ContentType=WindowsRuntime]
$asTask=([System.WindowsRuntimeSystemExtensions].GetMethods()|?{$_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'})[0]
function Await($op,[Type]$t){$task=$asTask.MakeGenericMethod($t).Invoke($null,@($op));$task.Wait()|Out-Null;$task.Result}
$eng=[Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages()
$res=@{}
foreach($f in Get-ChildItem $dir -Filter *.png){
  $file=Await ([Windows.Storage.StorageFile]::GetFileFromPathAsync($f.FullName)) ([Windows.Storage.StorageFile])
  $st=Await ($file.OpenAsync([Windows.Storage.FileAccessMode]::Read)) ([Windows.Storage.Streams.IRandomAccessStream])
  $dec=Await ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($st)) ([Windows.Graphics.Imaging.BitmapDecoder])
  $bmp=Await ($dec.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
  $r=Await ($eng.RecognizeAsync($bmp)) ([Windows.Media.Ocr.OcrResult])
  $res[$f.BaseName]=$r.Text; $st.Dispose()
}
$res|ConvertTo-Json|Out-File -Encoding utf8 $out
