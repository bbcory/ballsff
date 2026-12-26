# Turns one sound file into another with what Windows has (Media Foundation): nothing to install. Reads wav, mp3, flac, m4a.
#   powershell -NoProfile -ExecutionPolicy Bypass -File scripts/sound/convert.ps1 <in> <out.wav | out.m4a> [bits a second, for m4a]
# A wav comes out as 16 bits, one ear, 44100. An m4a (AAC) is what every iPhone plays.
param([string]$In, [string]$Out, [int]$Rate = 96000)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Storage.StorageFile, Windows.Storage, ContentType = WindowsRuntime]
$null = [Windows.Media.Transcoding.MediaTranscoder, Windows.Media.Transcoding, ContentType = WindowsRuntime]
$null = [Windows.Media.MediaProperties.MediaEncodingProfile, Windows.Media.MediaProperties, ContentType = WindowsRuntime]
$tasks = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 }
$one = ($tasks | Where-Object { $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' })[0]
$step = ($tasks | Where-Object { $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncActionWithProgress`1' })[0]
function Wait-For($op, $type) { $t = $one.MakeGenericMethod($type).Invoke($null, @($op)); if (-not $t.Wait(60000)) { throw 'too slow' }; $t.Result }
$src = Wait-For ([Windows.Storage.StorageFile]::GetFileFromPathAsync([IO.Path]::GetFullPath($In))) ([Windows.Storage.StorageFile])
$full = [IO.Path]::GetFullPath($Out)
$dir = Wait-For ([Windows.Storage.StorageFolder]::GetFolderFromPathAsync((Split-Path $full))) ([Windows.Storage.StorageFolder])
$dst = Wait-For ($dir.CreateFileAsync((Split-Path $full -Leaf), [Windows.Storage.CreationCollisionOption]::ReplaceExisting)) ([Windows.Storage.StorageFile])
$q = [Windows.Media.MediaProperties.AudioEncodingQuality]::Medium
if ($full -like '*.wav') { $p = [Windows.Media.MediaProperties.MediaEncodingProfile]::CreateWav($q); $p.Audio.BitsPerSample = 16; $p.Audio.Bitrate = 705600 }
else { $p = [Windows.Media.MediaProperties.MediaEncodingProfile]::CreateM4a($q); $p.Audio.Bitrate = $Rate }
$p.Audio.ChannelCount = 1; $p.Audio.SampleRate = 44100
$r = Wait-For ((New-Object Windows.Media.Transcoding.MediaTranscoder).PrepareFileTranscodeAsync($src, $dst, $p)) ([Windows.Media.Transcoding.PrepareTranscodeResult])
if (-not $r.CanTranscode) { throw "Windows can't: $($r.FailureReason)" }
$t = $step.MakeGenericMethod([double]).Invoke($null, @($r.TranscodeAsync()))
if (-not $t.Wait(120000)) { throw 'too slow' }
Write-Output "$((Get-Item $full).Length) bytes"
