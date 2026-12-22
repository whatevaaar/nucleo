# Cartuchos locales

La primera ranura conserva la clave histórica `saves/active`. Las demás usan `slot:2` y `slot:3`. La clave `selected` indica qué partida cargar y vale 1 por omisión. Los metadatos `info:N` se escriben junto con la partida dentro de la misma transacción de IndexedDB.

Cada historia tiene un ID independiente de la ranura, una fecha de creación y una revisión. En partidas anteriores a los cartuchos se usa la fecha del último guardado conocido. Cada escritura exige que la revisión leída y la selección sigan vigentes. Si otra pestaña ganó la carrera se rechaza la escritura atrasada.

## Recuperación y traslado

La copia anterior rota con cada escritura. Antes de migrar o reemplazar se conserva además una copia independiente. Si falla la validación se permite recuperar una copia válida desde Cartuchos. Las versiones futuras se conservan bloqueadas. Estas copias residen en el mismo navegador y se pierden si se borran los datos del sitio.

El archivo .nucleo v1 incluye un solo Snapshot y un SHA-256 de sus datos para detectar errores de transferencia. El archivo contiene datos legibles, incluido el nombre que usa el compañero para dirigirse al jugador. La importación requiere confirmación. Si dos ranuras locales tendrían el mismo ID, la copia recibe uno propio.

## Sincronización futura

SaveRepository sigue siendo el punto de escritura local. Un adaptador de SyncTransport podrá enviar el Snapshot confirmado tras la transacción, usando el ID como identidad de la historia. Guardar por separado la última etiqueta remota aceptada y las revisiones pendientes. Una revisión local no sustituye a la etiqueta remota. Si el servidor rechaza una escritura condicional, conservar ambas versiones hasta resolver el conflicto. No sincronizar la selección ni las copias de recuperación. Esta fase no realiza solicitudes de red.
