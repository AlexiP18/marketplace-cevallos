## Why
ECOMM-134: https://linear.app/joel-penaloza/issue/ECOMM-134

El registro de talleres debe:
- avisar que por ahora es privado para fabricantes y locales del cantón Cevallos;
- validar el identificador y la dirección;
- impedir que dos talleres usen la misma cuenta bancaria;
- recoger un consentimiento demostrable de términos y tratamiento de datos personales, conforme a la Ley Orgánica de Protección de Datos Personales (LOPDP).

## What Changes
- **Servidor (`multivendor`):**
  - `legal/seller-legal-documents.ts`: términos y condiciones, consentimiento, acuerdo de uso (4 páginas) y política de tratamiento de datos. Cada documento tiene versión y huella SHA-256; el consentimiento incorpora la huella de la política.
  - Entidad `SellerConsent` y migración `1791778800000-seller-consents`. Solo se agregan filas. La clave foránea usa `ON DELETE SET NULL` y las horas se guardan con zona horaria.
  - `SellerConsentService` verifica las tres aceptaciones antes de crear nada en la Shop API y guarda la evidencia con la IP y el navegador de la petición original. `consentEvidenceHash` permite comprobarla.
  - Cuenta única con `bankAccountKey` y `assertBankAccountsAvailable`, en el registro y en la edición del perfil.
- **API:**
  - Shop API: `sellerLegalDocuments`, `legalDocument`, `sellerBankAccountAvailable` (con límite de intentos) y `consents` en `RegisterSellerInput` y su resultado.
  - Admin API: `sellerProfileConsents`, solo para el superadministrador.
- **Dashboard:** tarjeta «Consentimientos del registro» en la ficha del taller.
- **Tienda:**
  - Funcionalidad `legal`: visor de bloques sin HTML, con solo enlaces internos, y página `/tratamiento-de-datos` enlazada en el pie.
  - Registro: aviso de Cevallos, identificador saneado, dirección en tres campos, comprobación de la cuenta y tres modales.
  - La acción del servidor reenvía la IP agregada por nginx y el navegador.
  - `street-address.mjs` pasa a `src/lib`.

## Impact
- **Migración nueva:** `seller_consent`.
- **Registro desde el dashboard:** no pide consentimientos, porque el superadministrador registra en nombre del taller.
- **Textos legales:** son un borrador. La Procuraduría Síndica del GAD debe revisarlos antes de producción, completar los canales de contacto y confirmar las citas legales.
