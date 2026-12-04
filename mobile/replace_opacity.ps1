Get-ChildItem -Path "$PSScriptRoot" -Recurse -Filter *.dart | ForEach-Object {
    $filePath = $_.FullName
    $content = Get-Content $filePath -Raw
    $newContent = $content -replace '\\.withOpacity\\(([^)]+)\\)', '.withValues(alpha: $1)'
    if ($newContent -ne $content) {
        # Optional: create backup
        Copy-Item -Path $filePath -Destination "$filePath.bak" -Force
        Set-Content -Path $filePath -Value $newContent -Encoding utf8
        Write-Host "Updated: $filePath"
    }
}
