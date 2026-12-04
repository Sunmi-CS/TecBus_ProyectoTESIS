Get-ChildItem -Path "$PSScriptRoot" -Recurse -Filter *.dart | ForEach-Object {
    $file = $_.FullName
    $original = Get-Content $file -Raw
    $new = $original -replace '\\.withOpacity\\(([^)]+)\\)', '.withValues(alpha: `$1)'
    if ($new -ne $original) {
        Copy-Item -Path $file -Destination "$file.bak" -Force
        Set-Content -Path $file -Value $new -Encoding utf8
        Write-Host "Updated: $file"
    }
}
