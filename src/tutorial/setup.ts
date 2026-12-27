// Shared by the copyable instructions and the optional fresh-install check.
export function setup(framework: 'express' | 'hono') {
  const dependencies = framework === 'express' ? 'express@5.3.0' : 'hono@4.13.26 @hono/node-server@2.1.6';
  return `mkdir acorn-${framework} && cd acorn-${framework} && mkdir vendor && (
  echo '{"private":true,"type":"module"}' > package.json
  app=$PWD
  cd "$RESTACT_JS" || exit 1
  for package in core runner ${framework}; do
    (cd "packages/$package" &&
      pnpm pack --pack-destination "$app/vendor") || exit 1
  done
) && pnpm add ${dependencies} jose@6.3.1 ./vendor/*.tgz`;
}
