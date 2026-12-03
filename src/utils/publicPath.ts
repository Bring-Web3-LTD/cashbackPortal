// A file from `public/` (themes, icons, translations, token symbols) under the
// build's base path: `/` normally, `/<env>/` for a temp env's portal, which is
// built with `vite build --base=/<env>/` and served from a sub-path.
export const publicPath = (path: string): string =>
    import.meta.env.BASE_URL + path.replace(/^\//, '')
