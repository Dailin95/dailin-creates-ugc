# Brief de diseño (pendiente de referencias)

**Estado: bloqueado hasta recibir y analizar las referencias visuales de Dailin.** No se escribe UI antes.

## Intención declarada
Editorial, premium, interactivo, con personalidad. Nada de dashboard genérico.

## Restricciones técnicas de diseño
- iPhone y iPad primero; objetivos táctiles ≥ 44 px; safe-areas; sin hover obligatorio.
- Navegación fluida (transiciones, gestos), PWA a pantalla completa.
- Modo claro/oscuro decidido tras ver referencias.
- Tipografía y paleta: se definen a partir de las referencias, no antes.

## Proceso
1. Dailin envía referencias.
2. Claude documenta aquí: paleta, tipografía, ritmo, composición, motion, componentes recurrentes y qué NO copiar.
3. Se crean tokens en `packages/ui`.
4. Se construye shell y se valida en viewports iPhone/iPad antes de seguir.
