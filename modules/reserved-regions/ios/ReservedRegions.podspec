Pod::Spec.new do |s|
  s.name           = 'ReservedRegions'
  s.version        = '1.0.0'
  s.summary        = 'The regions of the screen the system reserves (iPhone Duo)'
  s.description    = 'Reads UIKit reserved regions: the fold that divides the open iPhone Duo and the cameras that occlude the display.'
  s.license        = 'MIT'
  s.author         = 'Fordytech'
  s.homepage       = 'https://github.com/expo/expo'
  s.platforms      = {
    :ios => '16.4'
  }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.source_files = "**/*.{h,m,swift}"
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }
end
