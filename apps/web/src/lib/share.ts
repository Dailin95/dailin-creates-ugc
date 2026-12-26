/** Los enlaces que Dailin manda a las marcas. Salen del sitio donde está abierta la app. */
const root = () => `${window.location.origin}${import.meta.env.BASE_URL}`;
export const portfolioLink = () => root();
export const linksLink = () => `${root()}links`;
export const mediaKitLink = () => `${root()}media-kit`;
