## Migración
La función del índice solo la define `FootwearCatalogIndex1791776600000`. Producción y local tienen la misma definición (mismo md5 de `pg_get_functiondef`). La migración nueva se generó a partir de ese cuerpo, quitando únicamente la línea `UNION SELECT 'horma', …`, y lo aplica con `CREATE OR REPLACE`.

Orden: función nueva → trigger sin la columna → limpieza del índice → `DROP COLUMN`. Así nunca queda una función que lea una columna inexistente.

## Compatibilidad durante el despliegue
`deploy.sh` activa la API nueva y después compila la tienda: mientras tanto sirve la tienda anterior, que pide `filters { horma }`. Si el campo desapareciera del esquema, su catálogo fallaría unos minutos. Por eso:
- `FootwearFilterValues.horma` sigue en la API como obsoleto y siempre devuelve `[]`;
- `FootwearAttributeFilterInput.horma` sigue en la API como obsoleto y no filtra.

Se pueden quitar del esquema en un cambio posterior.
