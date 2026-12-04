// replace_with_opacity.dart
// Script to replace all occurrences of Color.withOpacity(x) with Color.withValues(alpha: x)
// Run with: `dart run e:/tecbus/replace_with_opacity.dart`
import 'dart:io';

void main() {
  final directory = Directory('e:/tecbus/lib');
  if (!directory.existsSync()) {
    print('Directory not found: ${directory.path}');
    return;
  }
  final dartFiles = directory
      .listSync(recursive: true)
      .where((entity) => entity is File && entity.path.endsWith('.dart'))
      .cast<File>();

  final regex = RegExp(r'\.withOpacity\(([^)]+)\)');
  int totalReplacements = 0;
  int filesModified = 0;

  for (final file in dartFiles) {
    final original = file.readAsStringSync();
    final newContent = original.replaceAllMapped(regex, (match) {
      totalReplacements++;
      final value = match.group(1)!.trim();
      return '.withValues(alpha: $value)';
    });
    if (newContent != original) {
      file.writeAsStringSync(newContent);
      filesModified++;
      print('Updated ${file.path}');
    }
  }
  print('Total files modified: $filesModified');
  print('Total replacements: $totalReplacements');
}
