export default {
  extends: ['stylelint-config-standard-scss'],
  rules: {
    // Artalk's own class names (atk-*) and the plugin's overrides keep the
    // upstream naming scheme, which does not follow a strict BEM pattern.
    'selector-class-pattern': null,
    'custom-property-pattern': null,
    // Sass variables follow the existing $kebab-case convention.
    'scss/dollar-variable-pattern': null,
  },
}
