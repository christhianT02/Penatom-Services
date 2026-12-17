# Guía de PeñaTom Service (para no expertos)

Esta guía explica cómo usar, instalar y mantener la app. No necesitas saber programar.

**Dirección de la app:** https://penatom-service.netlify.app

---

## 1. Primer ingreso

1. Abre la dirección en el celular.
2. Escribe el **usuario** (no importan las mayúsculas, tildes ni la "ñ") y el **PIN de 6 dígitos**.
3. Elige **quién eres** (Jhon Tomala o Jimmy Peñaloza). Esto se guarda en ese celular: desde ahí, todo lo que registres o cobres queda a tu nombre.
4. **Cambia el PIN temporal ahora mismo:** *Ajustes → Cambiar PIN*. Pon un PIN que solo ustedes dos sepan.

> La sesión queda abierta en cada celular. Solo vuelves a poner usuario y PIN si cierras sesión o si se cambia el PIN desde otro celular.

### Borrar el PIN temporal de Netlify (importante, una sola vez)

Cuando ya cambiaste el PIN y comprobaste que entras bien:

1. Entra a https://app.netlify.com e inicia sesión.
2. Abre el proyecto **penatom-service**.
3. Ve a **Project configuration → Environment variables**.
4. Busca **INITIAL_PIN**, abre su menú (⋯) y elige **Delete**.

Ya no hace falta. **No borres** `SESSION_SECRET` ni `INITIAL_USERNAME`.

---

## 2. Instalar la app en el celular

La app se instala como una aplicación más, con su ícono, sin pasar por ninguna tienda.

### Android (Chrome)
1. Abre la dirección en **Chrome**.
2. Toca el menú **⋮** (arriba a la derecha).
3. Elige **Instalar aplicación** (o **Añadir a la pantalla principal**).
4. Confirma. El ícono del carro amarillo aparece en tu pantalla.

### iPhone (Safari)
1. Abre la dirección en **Safari** (no sirve desde Chrome ni desde un enlace dentro de otra app).
2. Toca el botón **Compartir** (el cuadrado con una flecha hacia arriba, abajo en el centro).
3. Desliza y elige **Añadir a pantalla de inicio**.
4. Toca **Añadir**.

Abre siempre la app desde ese ícono.

---

## 3. El segundo socio

No hay que crear nada. El otro socio:
1. Abre la misma dirección en su celular.
2. Entra con el **mismo usuario y PIN**.
3. Elige **su nombre** en "¿Quién eres?".
4. Instala la app (sección 2).

Los dos ven lo mismo. Los cambios del otro aparecen solos en unos segundos (la pantalla se actualiza cada 10 segundos mientras está abierta y al volver a abrirla).

---

## 4. Uso diario

| Quiero… | Dónde |
|---|---|
| Registrar un viaje | **Inicio → + Nuevo viaje** |
| Ver quién me debe | **Inicio → Por cobrar** (toca un cliente para ver el detalle) |
| Cobrar un viaje | Toca al cliente → **Pagado ✓** |
| Cobrarle todo a un cliente | Toca al cliente → **Cobrar todo** |
| Recordarle la deuda por WhatsApp | Toca al cliente → **Recordar por WhatsApp** |
| Corregir o borrar un viaje | Toca al cliente → **Editar** / **Eliminar** (o desde **Historial**) |
| Buscar viajes pasados | **Historial** (filtros por fecha, cliente, motivo y estado) |
| Agregar un cliente | **Clientes → + Nuevo cliente** (o desde el formulario de viaje) |
| Cambiar los precios por defecto | **Ajustes → Valores por defecto** |
| Cambiar el texto del WhatsApp | **Ajustes → Mensaje de WhatsApp** |
| Cambiar el código de un socio (ej. 2JTO) | **Ajustes → Socios y códigos** |
| Sacar un reporte | **Ajustes → Exportar viajes** (Excel o CSV) |

**Quién hizo cada cosa:** cada viaje muestra la etiqueta de quien lo registró (**2JTO** = Jhon Tomala, **2JPE** = Jimmy Peñaloza) y cada pasajero pagado muestra la de quien cobró. Arriba a la derecha siempre ves tu propio código, para saber con quién está abierta la sesión de ese celular. Los códigos se pueden cambiar en *Ajustes → Socios y códigos*.

**Cómo se reparte un viaje compartido:** el valor total se divide en partes iguales entre los pasajeros. Si no sale exacto, los centavos sobrantes se le suman a los primeros ($10 entre 3 = $3.34, $3.33 y $3.33). Puedes cambiar a mano lo que paga cada uno; la app no te deja guardar si la suma no da el total.

**Sin internet:** la app abre, pero no puede registrar ni cobrar hasta que vuelva la conexión. Verás una franja roja arriba.

---

## 5. Olvidé el PIN o la cuenta quedó bloqueada

Tras 5 intentos fallidos la cuenta se bloquea 15 minutos. Si olvidaron el PIN:

1. Entra a https://app.netlify.com → proyecto **penatom-service** → **Project configuration → Environment variables**.
2. Agrega dos variables nuevas (**Add a variable**):
   - `RESET_PIN` = el PIN nuevo de 6 dígitos.
   - `RESET_ID` = una palabra cualquiera que no hayan usado antes, por ejemplo `reset1`.
3. Ve a **Deploys → Trigger deploy → Deploy site** y espera a que termine (1 a 2 minutos).
4. Entra con el usuario y el **PIN nuevo**. Esto además quita cualquier bloqueo.
5. Cámbialo por el que quieras en **Ajustes → Cambiar PIN**.
6. Borra `RESET_PIN` y `RESET_ID` de Netlify.

Si en el futuro necesitan otra recuperación, usen un `RESET_ID` distinto (por ejemplo `reset2`).

---

## 6. Respaldo de tus datos

Los datos viven en la base de datos de Netlify. Como respaldo simple, **exporta a Excel una vez al mes** (*Ajustes → Exportar viajes*) y guarda el archivo en tu correo o en Google Drive.

---

## 7. Costos y límites

- La app usa el plan de Netlify de tu cuenta. La base de datos y las funciones consumen **créditos** del plan.
- Para estar seguro de que no te quedas sin créditos, entra de vez en cuando a Netlify → tu cuenta → **Billing / Usage** y revisa cuánto llevas.
- La app consulta datos cada 10 segundos solo mientras está abierta y visible. Si la dejan abierta todo el día en un celular, eso suma consumo. Cerrarla cuando no se use ayuda.

---

## 8. Cambios y actualizaciones de la app

El código está en GitHub: `christhianT02/Penatom-Services`.

Para que Netlify publique solo cada vez que haya cambios en el código:
1. Netlify → proyecto → **Project configuration → Build & deploy → Continuous deployment → Link repository**.
2. Elige GitHub y el repositorio `Penatom-Services`.
3. Elige la rama de producción (`main` cuando los cambios estén unidos a ella).

Mientras no esté conectado, los cambios se publican a pedido.

> Las vistas previas (deploy previews) crean una copia de la base de datos con datos reales. No compartas esos enlaces.

---

## 9. Crearlo todo desde cero (por si algún día hace falta)

1. Crea una cuenta en https://netlify.com.
2. **Add new project → Import an existing project → GitHub** y elige el repositorio. Netlify detecta la configuración (`netlify.toml`) y crea la base de datos solo en el primer deploy.
3. En **Environment variables** agrega:
   - `SESSION_SECRET`: una frase larga cualquiera (mínimo 16 caracteres).
   - `INITIAL_USERNAME`: el usuario, por ejemplo `PenaTom123`.
   - `INITIAL_PIN`: un PIN de 6 dígitos.
4. **Deploys → Trigger deploy → Deploy site**.
5. Abre la dirección del sitio y entra con ese usuario y PIN. La cuenta se crea sola en el primer ingreso.
6. Cambia el PIN y borra `INITIAL_PIN` (sección 1).

---

## 10. Problemas frecuentes

| Problema | Qué hacer |
|---|---|
| "Usuario o PIN incorrecto" | Revisa el PIN. Si falla 5 veces, espera 15 minutos o usa la sección 5. |
| No me deja instalar en iPhone | Usa **Safari**, no Chrome. |
| No veo el cambio que hizo mi socio | Espera unos segundos o cierra y abre la app. |
| "Sin conexión" | Revisa tus datos móviles o el wifi. |
| Un cliente no tiene botón de WhatsApp | Le falta el teléfono: toca el aviso y agrégalo (formato `0991234567`). |
| No puedo borrar un cliente | Los clientes con viajes no se borran; márcalos como **inactivos** en su ficha. |
