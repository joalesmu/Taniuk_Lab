# Idiomas publicados de Taniuk Lab

`lista.json` contiene el índice de idiomas que aparece en **Ajustes → Idioma de la aplicación → Ver idiomas publicados**.

Cuando exista un paquete revisado, agrega una entrada con esta forma:

```json
{
  "codigo": "en",
  "nombre": "English",
  "version": 1,
  "avance": 100,
  "archivo": "en.json"
}
```

Coloca el archivo JSON indicado junto a `lista.json`. Debe tener `formato: "taniuk-lab-ui-language-1"`, metadatos de lengua y un objeto `textos`. Mantén `texto_original` y las variables entre llaves. Los paquetes parciales pueden publicarse; las claves vacías quedan en español.

No publiques propuestas no revisadas como idiomas oficiales. Conserva el crédito de quienes tradujeron y el aval comunitario cuando corresponda.
