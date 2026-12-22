#Requires -Version 5.1
<#
.SYNOPSIS
    ویدیوهای یک پوشه را در «محلِ مورد نظر» می‌گذارد و روی گیت‌هاب می‌فرستد تا
    من بتوانم بخوانمشان.

.DESCRIPTION
    محلِ مورد نظر یکی از این دو است:

      الف) اگر روی کامپیوترت کلونِ مخزنِ present-studio را داری، مسیرش را با
           -RepoPath بده؛ ویدیوها همان‌جا در پوشه‌ی refs/ کپی می‌شوند،
           کامیت می‌شوند و به برنچِ refs-videos می‌روند. هیچ چیزِ دیگری از
           پروژه دست نمی‌خورد و main هم تکان نمی‌خورد.

      ب) اگر کلون نداری، -RepoPath را نده؛ اسکریپت خودش یک کلونِ موقتِ
           کم‌عمق می‌گیرد، همان کار را می‌کند و آخرش کلون را پاک می‌کند.

    چرا گیت‌هاب لازم است: من در یک محیطِ جدا (سندباکس) کار می‌کنم و فایل‌های
    روی کامپیوترِ تو را نمی‌بینم. تنها پُلی که بین ما هست، همین مخزن است؛ پس
    ویدیوها باید **کامیت و push** شوند تا من `git fetch` بزنم و ببینمشان.
    یک کپیِ ساده در یک پوشه‌ی ویندوز برای من خواندنی نیست.

.PARAMETER Source
    پوشه‌ای که ویدیوها در آن است. پیش‌فرض: پوشه‌ی جاری.

.PARAMETER RepoPath
    مسیرِ کلونِ محلیِ مخزن. خالی = کلونِ موقتِ خودکار.

.PARAMETER DryRun
    فقط نشان بده چه می‌کند؛ هیچ کپی/کامیت/push ای انجام نمی‌شود.

.PARAMETER CopyOnly
    فقط کپی کن (بدونِ کامیت و push). برای وقتی که خودت می‌خواهی بعداً push کنی.

.PARAMETER Replace
    اگر برنچِ refs-videos از قبل هست، با --force-with-lease بازنویسی کن.

.EXAMPLE
    # ویدیوهای پوشه‌ی جاری، با کلونِ محلی، مستقیم به گیت‌هاب
    powershell -ExecutionPolicy Bypass -File .\send-videos.ps1 -RepoPath "C:\code\present-studio"

.EXAMPLE
    # بدونِ کلون: خودش کلونِ موقت می‌گیرد
    powershell -ExecutionPolicy Bypass -File .\send-videos.ps1 -Path "D:\Reels"

.EXAMPLE
    # فقط ببین چه می‌شود
    powershell -ExecutionPolicy Bypass -File .\send-videos.ps1 -RepoPath "C:\code\present-studio" -DryRun

.NOTES
    پیش‌نیاز: Git for Windows و یک‌بار ورود (Credential Manager یا gh auth login).
    این اسکریپت هیچ توکنی نمی‌گیرد و جایی ذخیره نمی‌کند.
#>
[CmdletBinding()]
param(
    [string]$Path = '.',
    [string]$RepoPath = '',
    [string]$Repo = 'https://github.com/sajadk2040-create/present-studio.git',
    [string]$Branch = 'refs-videos',
    [string]$Dest = 'refs',
    [string[]]$Extensions = @('.mp4', '.mov', '.m4v', '.webm', '.mkv', '.avi'),
    [switch]$Recurse,
    [switch]$DryRun,
    [switch]$CopyOnly,
    [switch]$Replace,
    [switch]$KeepWork
)

$ErrorActionPreference = 'Stop'

$MAX_FILE_MB = 95    # سقفِ گیت‌هاب ۱۰۰ است؛ حاشیه می‌گذاریم
$MAX_TOTAL_MB = 450

function Write-Step([string]$Text) { Write-Host ''; Write-Host "== $Text" -ForegroundColor Cyan }
function Write-Note([string]$Text) { Write-Host "   $Text" -ForegroundColor DarkGray }
function Write-Warn([string]$Text) { Write-Host "!  $Text" -ForegroundColor Yellow }
function Fail([string]$Text) { Write-Host ''; Write-Host "خطا: $Text" -ForegroundColor Red; exit 1 }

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

if (-not (Test-Path -LiteralPath $Path)) { Fail "مسیرِ ویدیوها «$Path» وجود ندارد." }
$sourceRoot = (Resolve-Path -LiteralPath $Path).Path

# ---------------------------------------------------------------- ۱. فهرستِ ویدیوها

Write-Step "ویدیوهای «$sourceRoot»"
$normalized = $Extensions | ForEach-Object { $_.ToLowerInvariant() }
$files = @(
    Get-ChildItem -LiteralPath $sourceRoot -File -Recurse:$Recurse |
        Where-Object { $normalized -contains $_.Extension.ToLowerInvariant() } |
        Where-Object { $_.Length -gt 0 } |
        Sort-Object FullName
)

if (-not $files.Count) {
    Fail ("در این پوشه ویدیویی با این پسوندها نبود: " + ($normalized -join ', ') + "`n" +
          '    یا مسیر را با -Path بده، یا اگر ویدیوها در زیرپوشه‌اند -Recurse را اضافه کن.')
}

$totalMB = [math]::Round((($files | Measure-Object -Property Length -Sum).Sum) / 1MB, 1)
$tooBig = @($files | Where-Object { $_.Length -gt ($MAX_FILE_MB * 1MB) })

$index = 0
$plan = @(foreach ($file in $files) {
    $index++
    [pscustomobject]@{
        Order  = $index
        Source = $file.FullName
        Name   = ('{0:D2}_{1}' -f $index, $file.Name)
        MB     = [math]::Round($file.Length / 1MB, 1)
    }
})

$plan | Format-Table -AutoSize Order, Name, MB | Out-String -Width 200 | Write-Host
Write-Note "$($files.Count) فایل، مجموعاً $totalMB مگابایت"

if ($tooBig.Count) {
    Write-Warn "این فایل‌ها از سقفِ $MAX_FILE_MB مگابایت بزرگ‌ترند و گیت‌هاب ردشان می‌کند:"
    foreach ($file in $tooBig) { Write-Warn ("   {0} — {1} مگابایت" -f $file.Name, [math]::Round($file.Length / 1MB, 1)) }
    Fail 'کوتاه‌ترشان کن (مثلاً ۱۰ ثانیه‌ی اول) یا کیفیت را پایین بیاور و باز اجرا کن. هیچ فایلی کپی نشد.'
}
if ($totalMB -gt $MAX_TOTAL_MB) {
    Write-Warn "مجموع ($totalMB مگابایت) از $MAX_TOTAL_MB بیشتر است؛ بهتر است دسته‌دسته بفرستی."
}

# ---------------------------------------------------------------- ۲. انتخابِ محل

$useLocal = [bool]$RepoPath
$work = ''

if ($CopyOnly -and -not $useLocal) {
    Fail ("با -CopyOnly باید مسیرِ کلون را با -RepoPath بدهی، وگرنه فایل‌ها در یک پوشه‌ی موقت کپی" +
          " می‌شوند و آخرِ کار پاک می‌شوند.`n    مثال: .\send-videos.ps1 -RepoPath `"C:\code\present-studio`" -CopyOnly")
}

if ($useLocal) {
    if (-not (Test-Path -LiteralPath $RepoPath)) { Fail "مسیرِ مخزن «$RepoPath» وجود ندارد." }
    $work = (Resolve-Path -LiteralPath $RepoPath).Path
    Write-Step "محلِ مورد نظر (کلونِ خودت): $work"
    & git -C $work rev-parse --show-toplevel 2>&1 | Out-Null
    if ($LASTEXITCODE -ne 0) {
        Fail "«$work» یک مخزنِ گیت نیست. یا مسیرِ درستِ کلون را بده، یا -RepoPath را خالی بگذار تا خودم کلون کنم."
    }
    $originalBranch = & git -C $work rev-parse --abbrev-ref HEAD 2>$null
    if (-not $CopyOnly) {
        # فقط تغییرِ فایل‌های ردیابی‌شده مهم است؛ فایلِ نو و کامیت‌نشده (مثلِ همین
        # اسکریپت یا پوشه‌های شخصی) جلوی کار را نمی‌گیرد و گم هم نمی‌شود.
        $dirty = & git -C $work status --porcelain --untracked-files=no 2>$null
        if ($dirty) {
            Write-Warn 'در این کلون تغییرِ کامیت‌نشده (روی فایل‌های ردیابی‌شده) هست:'
            foreach ($line in ($dirty | Select-Object -First 8)) { Write-Warn "   $line" }
            Fail ("برای اینکه چیزی از کارِ خودت گم نشود، اول تغییراتت را کامیت کن یا stash بزن (git stash)، بعد باز اجرا کن.`n" +
                  '    اگر فقط می‌خواهی فایل‌ها کپی شوند: -CopyOnly را اضافه کن.')
        }
    }
}
else {
    $work = Join-Path ([System.IO.Path]::GetTempPath()) ("present-refs-" + [guid]::NewGuid().ToString('N').Substring(0, 8))
    Write-Step "محلِ مورد نظر (کلونِ موقت): $work"
}

$destDir = Join-Path $work $Dest

# ---------------------------------------------------------------- ۳. آزمایشی

if ($DryRun) {
    Write-Step 'حالتِ آزمایشی (DryRun) — هیچ کپی/کامیت/push ای انجام نمی‌شود'
    Write-Note "مقصد: $work\$Dest"
    if ($CopyOnly) { Write-Note 'حالت: فقط کپی (بدونِ گیت)' }
    else { Write-Note "برنچ: $Branch   |   مخزن: $Repo" }
    foreach ($item in $plan) { Write-Note ("   {0}\  {1}  ({2} مگابایت)" -f $Dest, $item.Name, $item.MB) }
    Write-Host ''
    Write-Host 'برای اجرای واقعی، همین دستور را بدونِ -DryRun بزن.' -ForegroundColor Green
    exit 0
}

function Remove-Work {
    if (-not $work) { return }
    if ($useLocal) { return }               # کلونِ خودِ کاربر پاک نمی‌شود
    if ($KeepWork) { Write-Note "کلونِ موقت نگه داشته شد: $work"; return }
    if (Test-Path -LiteralPath $work) {
        Remove-Item -LiteralPath $work -Recurse -Force -ErrorAction SilentlyContinue
        Write-Note 'کلونِ موقت پاک شد.'
    }
}

try {
    if (-not $useLocal) {
        Write-Step 'کلونِ موقتِ مخزن'
        Invoke-Git -What 'کلون نشد. اتصال و دسترسی به گیت‌هاب را چک کن.' -GitArgs @('clone', '--quiet', '--depth', '1', $Repo, $work)
    }

    if (-not $CopyOnly) {
        $email = & git -C $work config user.email 2>$null
        if (-not $email) {
            Fail ("هویتِ git تنظیم نشده است. یک‌بار این دو خط را بزن و باز اجرا کن:`n" +
                  '    git config --global user.name "Your Name"`n' +
                  '    git config --global user.email "you@example.com"')
        }
        Write-Note "هویتِ کامیت: $email"

        # اگر برنچ از قبل روی ریموت هست، روی همان ادامه بده تا اجرای دوباره
        # non-fast-forward نشود و فایل‌های قبلی هم بمانند.
        & git -C $work fetch --quiet origin 2>$null | Out-Null
        & git -C $work rev-parse --verify --quiet "origin/$Branch" 2>$null | Out-Null
        $hasRemote = ($LASTEXITCODE -eq 0)

        Write-Step "ساختِ برنچِ $Branch"
        if ($hasRemote) {
            Write-Note "برنچ از قبل روی ریموت بود؛ روی همان ادامه می‌دهم."
            Invoke-Git -What 'ساختِ برنچ ممکن نشد.' -GitArgs @('-C', $work, 'checkout', '-B', $Branch, "origin/$Branch")
        }
        else {
            Invoke-Git -What 'ساختِ برنچ ممکن نشد.' -GitArgs @('-C', $work, 'checkout', '-B', $Branch)
        }
    }

    # ------------------------------------------------------------ ۴. کپی

    Write-Step "کپی در $destDir"
    if (-not (Test-Path -LiteralPath $destDir)) { New-Item -ItemType Directory -Path $destDir | Out-Null }
    foreach ($item in $plan) {
        Copy-Item -LiteralPath $item.Source -Destination (Join-Path $destDir $item.Name) -Force
        Write-Note ("{0} → {1}\{2}" -f (Split-Path $item.Source -Leaf), $Dest, $item.Name)
    }

    $manifest = @()
    $manifest += 'مرجعِ ویدیوهای نمونه‌های موشن‌گرافیک'
    $manifest += "تاریخ: $(Get-Date -Format 'yyyy-MM-dd HH:mm')"
    $manifest += "تعداد: $($plan.Count) فایل، مجموع $totalMB مگابایت"
    $manifest += ''
    foreach ($item in $plan) { $manifest += ("{0}`t{1} مگابایت`t{2}" -f $item.Name, $item.MB, (Split-Path $item.Source -Leaf)) }
    $manifest | Set-Content -LiteralPath (Join-Path $destDir 'MANIFEST.txt') -Encoding UTF8

    if ($CopyOnly) {
        Write-Step 'تمام شد — فقط کپی شد'
        Write-Host "   مسیر: $destDir" -ForegroundColor Green
        Write-Host '   حالا خودت کامیت و push کن: git add -f refs ; git commit -m "refs: videos" ; git push origin <branch>' -ForegroundColor DarkGray
        exit 0
    }

    # ------------------------------------------------------------ ۵. کامیت و push

    Write-Step 'کامیت'
    Invoke-Git -What 'افزودنِ فایل‌ها ممکن نشد.' -GitArgs @('-C', $work, 'add', '--force', '--', $Dest)
    $message = "refs: $($plan.Count) ویدیو برای بازبینیِ نمونه‌های موشن‌گرافیک"
    Invoke-Git -What 'کامیت ممکن نشد.' -GitArgs @('-C', $work, 'commit', '-m', $message)

    Write-Step "push به برنچِ $Branch"
    $pushArgs = @('-C', $work, 'push', '-u')
    if ($Replace) { $pushArgs += '--force-with-lease' }
    $pushArgs += @('origin', $Branch)

    & git @pushArgs 2>&1 | ForEach-Object { if ("$_".Trim()) { Write-Note "$_" } }
    if ($LASTEXITCODE -ne 0) {
        Write-Host ''
        if (-not $Replace) {
            Fail ("push رد شد. اگر برنچِ «$Branch» از قبل هست، با -Replace اجرا کن:`n" +
                  "    powershell -ExecutionPolicy Bypass -File .\send-videos.ps1 -RepoPath `"$work`" -Replace`n" +
                  '    اگر مشکل ورود بود: یک‌بار gh auth login بزن (یا پنجره‌ی Credential Manager را تأیید کن).')
        }
        Fail 'push با -Replace هم رد شد؛ خروجیِ بالا را برایم بفرست.'
    }

    # ------------------------------------------------------------ ۶. گزارش

    Write-Step 'انجام شد'
    if ($useLocal -and $originalBranch -and $originalBranch -ne $Branch) {
        & git -C $work checkout --quiet $originalBranch 2>$null | Out-Null
        if ($LASTEXITCODE -eq 0) { Write-Note "کلونِ تو به برنچِ قبلی برگشت: $originalBranch" }
        else { Write-Warn ('برنگشتن به برنچِ «' + $originalBranch + '» ممکن نشد؛ خودت این را بزن: git checkout ' + $originalBranch) }
    }
    $ownerRepo = $Repo -replace '^https://github\.com/', '' -replace '\.git$', ''
    Write-Host "   برنچ: $Branch" -ForegroundColor Green
    Write-Host "   نشانی: https://github.com/$ownerRepo/tree/$Branch/$Dest" -ForegroundColor Green
    Write-Host ''
    Write-Host '   این خط را برایم بفرست: «آپلود شد — refs-videos»' -ForegroundColor Green
}
finally {
    Remove-Work
}
