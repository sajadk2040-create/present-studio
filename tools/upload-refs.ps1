#Requires -Version 5.1
<#
.SYNOPSIS
    ویدیوهای پوشه‌ی جاری را روی یک برنچِ جدا در مخزنِ گیت‌هاب می‌گذارد.

.DESCRIPTION
    برای بازبینیِ نمونه‌های موشن‌گرافیک لازم است ویدیوها داخلِ خودِ مخزن باشند
    (نه ضمیمه‌ی ایشو، چون آن مسیر از سندباکسِ من بسته است). این اسکریپت:

      1. ویدیوهای پوشه را پیدا می‌کند و حجمشان را می‌سنجد،
      2. یک کلونِ موقتِ کم‌عمق از مخزن می‌گیرد (هیچ‌چیز از پروژه‌ی محلی دست نمی‌خورد)،
      3. فایل‌ها را با نامِ مرتب (01_…، 02_…) در پوشه‌ی refs/ کپی می‌کند،
      4. یک MANIFEST.txt کنارشان می‌گذارد،
      5. برنچِ refs-videos را می‌سازد و push می‌کند،
      6. کلونِ موقت را پاک می‌کند.

    برنچِ main دست‌نخورده می‌ماند و بعد از بازبینی می‌شود همین برنچ را پاک کرد.

.PARAMETER Path
    پوشه‌ای که ویدیوها در آن است. پیش‌فرض: پوشه‌ی جاری.

.PARAMETER Recurse
    زیرپوشه‌ها را هم بگرد (پیش‌فرض: فقط همان پوشه).

.PARAMETER DryRun
    فقط نشان بده چه کاری می‌کند؛ هیچ clone و push ای انجام نمی‌شود.

.PARAMETER Replace
    اگر برنچ refs-videos از قبل هست، با --force-with-lease بازنویسی کن.

.EXAMPLE
    powershell -ExecutionPolicy Bypass -File .\upload-refs.ps1

.EXAMPLE
    powershell -ExecutionPolicy Bypass -File .\upload-refs.ps1 -Path "D:\Videos" -DryRun

.NOTES
    پیش‌نیاز: Git for Windows و یک‌بار ورود به گیت‌هاب
    (یا `gh auth login` یا Git Credential Manager). این اسکریپت هیچ توکنی
    نمی‌گیرد و جایی ذخیره نمی‌کند.
#>
[CmdletBinding()]
param(
    [string]$Path = '.',
    [string]$Repo = 'https://github.com/sajadk2040-create/present-studio.git',
    [string]$Branch = 'refs-videos',
    [string]$Dest = 'refs',
    [string[]]$Extensions = @('.mp4', '.mov', '.m4v', '.webm', '.mkv', '.avi'),
    [switch]$Recurse,
    [switch]$DryRun,
    [switch]$Replace,
    [switch]$KeepWork
)

$ErrorActionPreference = 'Stop'

# سقفِ گیت‌هاب: ۱۰۰ مگابایت برای هر فایل؛ حاشیه‌ی امن می‌گذاریم.
$MAX_FILE_MB = 95
$MAX_TOTAL_MB = 450

function Write-Step([string]$Text) {
    Write-Host ''
    Write-Host "== $Text" -ForegroundColor Cyan
}

function Write-Note([string]$Text) {
    Write-Host "   $Text" -ForegroundColor DarkGray
}

function Write-Warn([string]$Text) {
    Write-Host "!  $Text" -ForegroundColor Yellow
}

function Fail([string]$Text) {
    Write-Host ''
    Write-Host "خطا: $Text" -ForegroundColor Red
    exit 1
}

function Invoke-Git {
    param([string[]]$GitArgs, [string]$What)
    $output = & git @GitArgs 2>&1
    $code = $LASTEXITCODE
    foreach ($line in $output) { if ("$line".Trim()) { Write-Note "$line" } }
    if ($code -ne 0) {
        Fail "$What`n    دستور: git $($GitArgs -join ' ')`n    کدِ خروج: $code"
    }
}

# ---------------------------------------------------------------- ۰. پیش‌نیاز

Write-Step 'بررسیِ پیش‌نیازها'
if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
    Fail 'git پیدا نشد. اول Git for Windows را نصب کن: https://git-scm.com/download/win'
}
$gitVersion = & git --version
Write-Note "git: $gitVersion"

if (-not (Test-Path -LiteralPath $Path)) { Fail "مسیرِ «$Path» وجود ندارد." }
$root = (Resolve-Path -LiteralPath $Path).Path

# ---------------------------------------------------------------- ۱. فهرستِ ویدیوها

Write-Step "ویدیوهای «$root»"
$normalized = $Extensions | ForEach-Object { $_.ToLowerInvariant() }
$files = @(
    Get-ChildItem -LiteralPath $root -File -Recurse:$Recurse |
        Where-Object { $normalized -contains $_.Extension.ToLowerInvariant() } |
        Where-Object { $_.Length -gt 0 } |
        Sort-Object FullName
)

if (-not $files.Count) {
    Fail ("در این پوشه ویدیویی با این پسوندها نبود: " + ($normalized -join ', ') + "`n" +
          '    یا مسیر را با -Path بده، یا اگر ویدیوها در زیرپوشه‌اند -Recurse را اضافه کن.')
}

$totalBytes = ($files | Measure-Object -Property Length -Sum).Sum
$totalMB = [math]::Round($totalBytes / 1MB, 1)
$tooBig = @($files | Where-Object { $_.Length -gt ($MAX_FILE_MB * 1MB) })

$index = 0
$plan = @(foreach ($file in $files) {
    $index++
    [pscustomobject]@{
        Order = $index
        Source = $file.FullName
        Name = ('{0:D2}_{1}' -f $index, $file.Name)
        MB = [math]::Round($file.Length / 1MB, 1)
    }
})

$plan | Format-Table -AutoSize Order, Name, MB | Out-String -Width 200 | Write-Host
Write-Note "$($files.Count) فایل، مجموعاً $totalMB مگابایت"

if ($tooBig.Count) {
    Write-Warn ("این فایل‌ها از سقفِ $MAX_FILE_MB مگابایت بزرگ‌ترند و گیت‌هاب ردشان می‌کند:")
    foreach ($file in $tooBig) { Write-Warn ("   {0} — {1} مگابایت" -f $file.Name, [math]::Round($file.Length / 1MB, 1)) }
    Fail 'کوتاه‌ترشان کن (مثلاً ۱۰ ثانیه‌ی اول) یا کیفیت را پایین بیاور و باز اجرا کن. هیچ فایلی کپی نشد.'
}
if ($totalMB -gt $MAX_TOTAL_MB) {
    Write-Warn "مجموع ($totalMB مگابایت) از $MAX_TOTAL_MB بیشتر است؛ بهتر است دسته‌دسته بفرستی."
}

# ---------------------------------------------------------------- ۲. آماده‌سازیِ کلون

if ($DryRun) {
    Write-Step 'حالتِ آزمایشی (DryRun) — هیچ clone/commit/push ای انجام نمی‌شود'
    Write-Note "مقصد: $Repo  →  برنچِ $Branch  →  پوشه‌ی $Dest/"
    $plan | ForEach-Object { Write-Note ("   {0}/{1}  ({2} مگابایت)" -f $Dest, $_.Name, $_.MB) }
    Write-Host ''
    Write-Host 'برای اجرای واقعی، همین دستور را بدونِ -DryRun بزن.' -ForegroundColor Green
    exit 0
}

$work = Join-Path ([System.IO.Path]::GetTempPath()) ("present-refs-" + [guid]::NewGuid().ToString('N').Substring(0, 8))

function Remove-Work {
    if ($KeepWork) {
        Write-Note "کلونِ موقت نگه داشته شد: $work"
        return
    }
    if (Test-Path -LiteralPath $work) {
        Remove-Item -LiteralPath $work -Recurse -Force -ErrorAction SilentlyContinue
        Write-Note 'کلونِ موقت پاک شد.'
    }
}

try {
    Write-Step 'کلونِ موقتِ مخزن'
    Invoke-Git -What 'کلون نشد. اتصال و دسترسی به گیت‌هاب را چک کن.' -GitArgs @('clone', '--quiet', '--depth', '1', $Repo, $work)

    # هویتِ کامیت: اگر تنظیم نشده، پیامِ اقدام‌دار بده (هیچ‌چیز را بی‌صدا عوض نمی‌کنیم)
    $email = & git -C $work config user.email 2>$null
    if (-not $email) {
        Fail ("هویتِ git تنظیم نشده است. یک‌بار این دو خط را بزن و باز اجرا کن:`n" +
              '    git config --global user.name "Your Name"`n' +
              '    git config --global user.email "you@example.com"')
    }
    Write-Note "هویتِ کامیت: $email"

    Write-Step "ساختِ برنچِ $Branch"
    Invoke-Git -What 'ساختِ برنچ ممکن نشد.' -GitArgs @('-C', $work, 'checkout', '-B', $Branch)

    # ------------------------------------------------------------ ۳. کپیِ فایل‌ها

    Write-Step "کپی در $Dest/"
    $destDir = Join-Path $work $Dest
    if (-not (Test-Path -LiteralPath $destDir)) {
        New-Item -ItemType Directory -Path $destDir | Out-Null
    }
    foreach ($item in $plan) {
        Copy-Item -LiteralPath $item.Source -Destination (Join-Path $destDir $item.Name) -Force
        Write-Note ("{0} → {1}/{2}" -f (Split-Path $item.Source -Leaf), $Dest, $item.Name)
    }

    $manifest = @()
    $manifest += 'مرجعِ ویدیوهای نمونه‌های موشن‌گرافیک'
    $manifest += "تاریخ: $(Get-Date -Format 'yyyy-MM-dd HH:mm')"
    $manifest += "تعداد: $($plan.Count) فایل، مجموع $totalMB مگابایت"
    $manifest += ''
    foreach ($item in $plan) {
        $manifest += ("{0}`t{1} مگابایت`t{2}" -f $item.Name, $item.MB, (Split-Path $item.Source -Leaf))
    }
    $manifestPath = Join-Path $destDir 'MANIFEST.txt'
    $manifest | Set-Content -LiteralPath $manifestPath -Encoding UTF8

    # ------------------------------------------------------------ ۴. کامیت و push

    Write-Step 'کامیت'
    Invoke-Git -What 'افزودنِ فایل‌ها ممکن نشد.' -GitArgs @('-C', $work, 'add', '--force', '--', $Dest)
    $message = "refs: $($plan.Count) ویدیو برای بازبینیِ نمونه‌های موشن‌گرافیک"
    Invoke-Git -What 'کامیت ممکن نشد.' -GitArgs @('-C', $work, 'commit', '-m', $message)

    Write-Step "push به برنچِ $Branch"
    # گزینه‌ها پیش از refspec می‌آیند تا در همه‌ی نسخه‌های git یکسان خوانده شوند
    $pushArgs = @('-C', $work, 'push', '-u')
    if ($Replace) { $pushArgs += '--force-with-lease' }
    $pushArgs += @('origin', $Branch)

    & git @pushArgs 2>&1 | ForEach-Object { if ("$_".Trim()) { Write-Note "$_" } }
    if ($LASTEXITCODE -ne 0) {
        Write-Host ''
        if (-not $Replace) {
            Fail ("push رد شد. اگر برنچِ «$Branch» از قبل هست، با -Replace اجرا کن:`n" +
                  "    powershell -ExecutionPolicy Bypass -File .\upload-refs.ps1 -Replace`n" +
                  '    اگر مشکل ورود بود: یک‌بار `gh auth login` بزن (یا Credential Manager را تأیید کن).')
        }
        Fail 'push با -Replace هم رد شد؛ خروجیِ بالا را برایم بفرست.'
    }

    # ------------------------------------------------------------ ۵. گزارش

    Write-Step 'انجام شد'
    $ownerRepo = $Repo -replace '^https://github\.com/', '' -replace '\.git$', ''
    Write-Host "   برنچ: $Branch" -ForegroundColor Green
    Write-Host "   نشانی: https://github.com/$ownerRepo/tree/$Branch/$Dest" -ForegroundColor Green
    Write-Host ''
    Write-Host '   این خط را برایم بفرست: «آپلود شد — برنچ refs-videos»' -ForegroundColor Green
    Write-Host '   (نامِ برنچ در پیامِ تو برای من کافی است؛ خودم fetch می‌کنم.)' -ForegroundColor DarkGray
}
finally {
    Remove-Work
}
