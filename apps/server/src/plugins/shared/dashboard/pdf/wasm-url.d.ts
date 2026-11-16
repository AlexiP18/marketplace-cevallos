// Vite devuelve la URL del archivo con el sufijo `?url` (ECOMM-86: motor WASM de Forme).
declare module '*.wasm?url' {
    const url: string;
    export default url;
}
