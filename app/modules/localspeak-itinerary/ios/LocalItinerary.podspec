Pod::Spec.new do |s|
  s.name = 'LocalItinerary'
  s.version = '1.0.0'
  s.summary = 'Read a selected travel document on device'
  s.homepage = 'https://github.com/dmares06/spanish-copilot'
  s.author = 'LocalSpeak'
  s.license = 'Proprietary'
  s.source = { :git => 'https://github.com/dmares06/spanish-copilot.git' }
  s.platform = :ios, '16.4'
  s.swift_version = '5.9'
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.frameworks = 'PDFKit', 'UniformTypeIdentifiers'
  s.source_files = '*.swift'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
end
