import breakpoints from '../../src/ui/responsive-breakpoints.json' with { type: 'json' };

const screenQueries = Object.fromEntries(Object.entries(breakpoints.screen)
  .map(([size, width]) => ['--bp-' + size, '(min-width: ' + width + 'px)']));

export const mediaQueries = Object.freeze({
  ...screenQueries,
  '--bp-below-md': '(max-width: ' + (breakpoints.screen.md - 1) + 'px)',
  ...breakpoints.media,
});

function expandQueries(rule, queries) {
  rule.params = rule.params.replace(/\(\s*(--[\w-]+)\s*\)/g, (_, name) => {
    if (!Object.hasOwn(queries, name)) throw rule.error('Unknown responsive breakpoint: ' + name);
    return queries[name];
  });
}

// Expand aliases during CSS processing, not at runtime: Safari receives plain media queries.
export function responsiveBreakpoints() {
  return {
    postcssPlugin: 'footsteps-responsive-breakpoints',
    AtRule: {
      media: rule => expandQueries(rule, mediaQueries),
      container: rule => expandQueries(rule, breakpoints.container),
    },
  };
}
