"""Genera las páginas /juegos/, las guías, sitemap.xml y robots.txt. Uso: python3 scripts/generar_juegos.py
Editar el contenido aquí, no en los HTML. Las reglas salen de los tutoriales de la app: si cambian allí, cambiar aquí."""
import json, html
from pathlib import Path
R = Path(__file__).resolve().parent.parent
BASE = "https://fingames.finboard.me"
IOS = "https://apps.apple.com/es/app/id6841857574"
AND = "https://play.google.com/store/apps/details?id=me.finboard.fingames&referrer=utm_source%3Dweb%26utm_medium%3Dorganic"

# slug, nombre, emoji, título SEO, descripción, entradilla, reglas, trucos (título, texto), preguntas, captura, relacionados
J = [
("regal-puzzle-coronas","Regal","👑","Puzzle de las coronas: reglas y trucos para resolver Regal",
 "Cómo se juega al puzzle de las coronas: una por fila, columna y color, sin que se toquen. Reglas, trucos y un tablero nuevo cada día.",
 "Un tablero de colores y una sola idea: colocar las coronas sin que se estorben. Se entiende en un minuto y engancha porque nunca hace falta adivinar.",
 ["Pon exactamente una corona en cada fila, en cada columna y en cada región de color.","Dos coronas nunca se tocan, ni siquiera en diagonal.","Marca con una X las casillas donde no puede ir corona. Cada tablero tiene una única solución."],
 [("Empieza por el color más pequeño","Si una región tiene una o dos casillas, casi te da la corona hecha. Resuélvela primero y tacha su fila, su columna y las casillas que la rodean."),
  ("Busca colores encerrados en una línea","Si todas las casillas libres de un color están en la misma fila, la corona de esa fila es suya. Tacha el resto de la fila en los demás colores."),
  ("Cuenta de dos en dos","Si dos colores solo caben en las mismas dos filas, esas dos filas ya están ocupadas. Ningún otro color puede poner corona en ellas."),
  ("Prueba a ver qué rompe","Antes de colocar una corona dudosa, mira qué tacharía. Si deja a otro color sin casillas, ahí no va.")],
 [("¿Hay que adivinar?","No. Cada tablero de Regal tiene una única solución y se llega a ella solo con lógica."),("¿En qué se parece a un sudoku?","En que cada fila y cada columna llevan una pieza y no más. Aquí las regiones son de colores con formas irregulares, y las piezas no pueden tocarse.")],"07-game",["sextet-mini-sudoku-6x6","nonet-sudoku-diario","suspect-puzzle-misterio"]),
("vault-palabra-del-dia","Vault","🔐","La palabra del día en español: cómo acertar en 6 intentos",
 "Adivina la palabra del día de 5 letras en 6 intentos. Reglas, estrategia para la primera palabra y trucos pensados para el español.",
 "Una caja fuerte, una palabra de cinco letras y seis intentos. La palabra es la misma para todo el mundo y cambia a medianoche.",
 ["Escribe una palabra de 5 letras y pruébala. Tienes 6 intentos.","Las letras en lila están en su sitio. Las que tienen un anillo rosa están en la palabra, pero en otro lugar. Las apagadas no están.","Las tildes no cuentan y la Ñ es una letra más."],
 [("Abre con vocales y consonantes frecuentes","En español mandan la A, la E y la O, y entre las consonantes, la S, la R, la N y la L. Una palabra como «SERIA» o «RENAL» descarta mucho de golpe."),
  ("Usa el segundo intento para explorar","Si el primero acierta poco, prueba otras cinco letras distintas. A veces compensa más que insistir con las que ya tienes."),
  ("Piensa en las letras repetidas","«CARRO», «PERRO» o «MAMÁS» existen. Si nada encaja, puede que una letra vaya dos veces."),
  ("Mira cómo acaban las palabras","Muchas palabras de cinco letras terminan en A, O o S. Si sabes la última, el resto se ordena solo.")],
 [("¿Cuándo sale la palabra nueva?","Cada día a medianoche, y es la misma para todo el mundo."),("¿Las tildes cuentan?","No. «ÁRBOL» se escribe ARBOL. La Ñ sí es una letra distinta de la N.")],"08-vaultGame",["escala-escalera-de-palabras","twine-sopa-de-letras","regal-puzzle-coronas"]),
("sextet-mini-sudoku-6x6","Sextet","🔢","Mini sudoku 6×6: reglas, trucos y uno nuevo cada día",
 "Aprende a resolver un mini sudoku de 6×6: reglas, técnicas para empezar y consejos para bajar tu tiempo. Uno diario en FinGames.",
 "Toda la lógica del sudoku en un tablero que cabe en una pausa. Es el mejor sitio para empezar si el de 9×9 se te hace largo.",
 ["Coloca los números del 1 al 6 en cada fila, en cada columna y en cada bloque, sin repetir.","Los bloques son de 2 filas por 3 columnas.","Si repites una cifra, se marca en rojo."],
 [("Ve a la línea más llena","Una fila con cuatro o cinco cifras puestas casi se acaba sola. Empieza por ahí y deja las vacías para el final."),
  ("Sigue una cifra por todo el tablero","Elige la que más se repite y mira en qué bloques falta. Las filas y columnas donde ya está te dejan muy pocas casillas posibles."),
  ("Notas, pero pocas","Apunta candidatos solo cuando queden dos opciones en una casilla. Con seis cifras, llenarlo todo de notas estorba más que ayuda."),
  ("Revisa lo que acabas de cambiar","Cada cifra que colocas afecta a una fila, una columna y un bloque. Mira esos tres sitios antes de saltar a otra zona.")],
 [("¿El mini sudoku es más fácil que el normal?","Sí, porque hay menos casillas y menos cifras que controlar. Las técnicas básicas son las mismas."),("¿Sirve para aprender?","Mucho. Practicas las mismas ideas que en el 9×9, con partidas de pocos minutos.")],None,["nonet-sudoku-diario","duo-soles-y-lunas","regal-puzzle-coronas"]),
("mosaic-nonograma-diario","Mosaic","🧩","Nonogramas: cómo se resuelven paso a paso",
 "Qué es un nonograma y cómo resolverlo sin adivinar: la técnica del solape, los bordes y las X. Un dibujo nuevo cada día en Mosaic.",
 "Los números de los márgenes esconden un dibujo. Se pintan casillas, se tachan otras y poco a poco aparece la imagen.",
 ["Los números de cada fila y columna dicen cuántas casillas seguidas hay que pintar, y en qué orden.","Entre dos grupos hay siempre al menos una casilla vacía.","En Mosaic tienes 3 vidas: pintar una casilla que va en blanco gasta una."],
 [("La técnica del solape","Si un grupo ocupa casi toda la línea, su centro es seguro. Un bloque de 4 en 5 casillas siempre pinta las 3 del medio, empiece donde empiece."),
  ("Suma los números y los huecos","Un «3 1» necesita 5 casillas: tres, un hueco y otra. Si la línea mide justo eso, está resuelta."),
  ("Aprovecha los bordes","Cuando sabes que la primera casilla de una línea va pintada, el primer grupo empieza ahí y lo puedes completar entero."),
  ("Las X valen tanto como los cuadros","Tachar lo que seguro va vacío parte la línea en trozos más cortos, y en un trozo corto el solape vuelve a funcionar.")],
 [("¿Qué es un nonograma?","Un puzzle de lógica en el que los números de filas y columnas indican qué casillas pintar para formar un dibujo. También se le llama crucigrama japonés."),("¿Hay que saber dibujar?","No. El dibujo sale solo al seguir los números.")],"10-mosaicGame",["atoll-puzzle-islas","sonar-buscaminas-diario","route-unir-numeros"]),
("route-unir-numeros","Route","🧭","Unir números con un solo camino: reglas y estrategia",
 "Une los números en orden con un único camino que pase por todas las casillas. Reglas de Route y trucos para no quedarte encerrado.",
 "Un dedo, un camino y un tablero que tiene que quedar lleno. Lo difícil no es llegar al último número, sino no dejarte nada por el camino.",
 ["Empieza en el 1 y avanza de casilla en casilla, en horizontal o en vertical.","Pasa por los números en orden y termina en el último.","El camino tiene que cubrir todas las casillas, sin cruzar los muros."],
 [("Las esquinas mandan","A una esquina solo se entra por un lado y se sale por el otro. Salvo que sea el principio o el final, el camino pasa por sus dos vecinas."),
  ("No dejes casillas sueltas","Si al avanzar aíslas una casilla con una sola salida, nunca podrás entrar y salir de ella. Vuelve atrás en ese momento."),
  ("Recorre los bordes con cabeza","Dejar una franja de una casilla junto al borde obliga a recorrerla de una vez. Mira si te conviene antes de separarte."),
  ("Piensa desde el final","El último número también tiene pocos accesos. Reservar su entrada te ahorra rehacer medio tablero.")],
 [("¿Se puede volver atrás?","Sí. Retrocede por el camino o toca una de sus casillas para cortarlo ahí."),("¿Hay más de una solución?","No. Cada tablero de Route tiene una única solución.")],"11-routeGame",["contour-puzzle-lazo","atoll-puzzle-islas","meld-fusionar-numeros"]),
("atoll-puzzle-islas","Atoll","🏝️","Puzzle de islas (nurikabe): reglas y técnicas básicas",
 "Cómo resolver un nurikabe, el puzzle de las islas: cada número es una isla y el mar queda unido. Reglas y trucos para empezar.",
 "Pinta el mar y deja las islas a flote. Atoll sigue las reglas del nurikabe, un clásico japonés de lógica.",
 ["Cada número es una isla con ese número de casillas.","Dos islas no se tocan por los lados.","El mar queda todo unido y no puede formar bloques de 2×2."],
 [("Rodea los unos","Un 1 ya es una isla completa: todo lo que lo toca por los lados es mar."),
  ("Separa los números vecinos","Si dos números tienen una sola casilla entre ellos, esa casilla es mar. Si están en diagonal, las dos casillas que comparten también lo son."),
  ("Vigila los cuadrados de 2×2","Si ya hay tres casillas de mar en un cuadrado, la cuarta es tierra por fuerza."),
  ("Pregúntate quién llega","Una casilla a la que ninguna isla puede llegar con su tamaño es mar. Al revés, el mar que se queda encerrado necesita una salida.")],
 [("¿Qué es un nurikabe?","Un puzzle japonés en el que se pinta el mar alrededor de islas de tamaño fijo. Atoll usa esas mismas reglas."),("¿Por dónde se empieza?","Por los unos y por los números que están muy cerca entre sí. Dan casillas seguras desde el primer momento.")],"12-atollGame",["mosaic-nonograma-diario","contour-puzzle-lazo","plots-puzzle-rectangulos"]),
("plots-puzzle-rectangulos","Plots","🌱","Puzzle de rectángulos (shikaku): cómo repartir el tablero",
 "Divide el tablero en rectángulos con un solo número dentro, que marca su tamaño. Reglas de Plots y trucos para resolver un shikaku.",
 "Un huerto, unos cuantos números y muchas formas de repartirlo mal. Plots parte de las reglas del shikaku y añade una pista: la forma de cada parcela.",
 ["Divide el tablero en rectángulos, sin huecos.","Cada parcela lleva un solo número, que dice cuántas casillas tiene.","La etiqueta indica la forma: cuadrada, apaisada o alargada."],
 [("Empieza por los números grandes","Un 12 o un 10 solo caben en unos pocos sitios. Los pequeños se acomodan después."),
  ("Los primos son una tira","Un 5 o un 7 solo pueden ser una fila o una columna de casillas. Con la etiqueta de forma, ya sabes cuál de las dos."),
  ("Mira las esquinas","Cada esquina pertenece a alguna parcela. Pregúntate qué números pueden llegar hasta ella: a menudo es uno solo."),
  ("Una parcela, un número","Si un rectángulo pisa dos números, no vale. Esa regla descarta casi todas las opciones de los grandes.")],
 [("¿Qué es un shikaku?","Un puzzle japonés que consiste en dividir una cuadrícula en rectángulos, cada uno con un número igual a su área."),("¿Qué significa «apaisada»?","Más ancha que alta. «Alargada» es lo contrario.")],None,["atoll-puzzle-islas","sextet-mini-sudoku-6x6","route-unir-numeros"]),
("twine-sopa-de-letras","Twine","🧵","Sopa de letras donde se usan todas: cómo jugar a Twine",
 "Una sopa de letras distinta: las palabras doblan esquinas y cada letra se usa una sola vez. Reglas y trucos para encontrar la primera.",
 "Aquí no sobra ninguna letra. Las palabras serpentean por el tablero y, cuando las encuentras todas, no queda un hueco.",
 ["Traza palabras pasando por letras vecinas: arriba, abajo o a los lados.","Cada letra pertenece a una sola palabra y hay que usarlas todas.","Arriba ves cuántas palabras faltan y cuántas letras tiene cada una."],
 [("Empieza por una esquina","La letra de la esquina solo tiene dos vecinas. Es el sitio con menos caminos posibles."),
  ("Busca las letras raras","Una Ñ, una J o una Z admiten pocas compañeras. Tira de ese hilo."),
  ("Usa las longitudes","Si te falta una palabra de cuatro letras y queda una zona de cuatro, ya sabes dónde está."),
  ("No aísles letras","Si al marcar una palabra dejas una letra sola, esa palabra no era o iba por otro lado.")],
 [("¿Las palabras van en diagonal?","No. Solo se pasa a la letra de arriba, de abajo o de los lados."),("¿Está en español?","Sí. Todas las palabras de Twine son en español.")],None,["vault-palabra-del-dia","escala-escalera-de-palabras","route-unir-numeros"]),
("meld-fusionar-numeros","Meld","💧","Juego de fusionar números: cómo dejar una sola gota",
 "Junta gotas iguales hasta que solo quede una. Reglas de Meld y la estrategia para no quedarte con números sueltos.",
 "Dos gotas iguales se funden en su suma. Suena fácil hasta que te queda una sin pareja en la otra punta del tablero.",
 ["Arrastra una gota sobre una vecina igual, arriba, abajo o a los lados.","Se funden en su suma en la casilla donde la sueltas. La que dejas queda vacía para siempre.","Ganas cuando queda una sola gota."],
 [("Calcula la última gota","Suma todos los números del tablero: eso valdrá la gota final. El último movimiento une dos gotas de la mitad."),
  ("Rescata primero las aisladas","La gota con menos vecinas es la que antes se queda atascada. Dale pareja pronto."),
  ("Elige bien dónde sueltas","Fundir hacia un lado o hacia el otro da el mismo número en distinto sitio. Suelta donde haya compañía."),
  ("Piensa hacia atrás","Imagina las dos gotas finales juntas y pregúntate de qué mitades del tablero salen.")],
 [("¿Las gotas caen o se mueven solas?","No. Se quedan donde están, y por eso importa tanto el orden."),("¿Se puede deshacer?","Sí, y en el resultado que compartes se ve cuántas veces lo has hecho.")],None,["route-unir-numeros","focus-tabla-de-numeros","duo-soles-y-lunas"]),
("duo-soles-y-lunas","Duo","☀️","Soles y lunas: reglas y trucos del puzzle binario",
 "Mitad soles, mitad lunas y nunca tres iguales seguidos. Cómo resolver un puzzle binario paso a paso, con trucos para empezar.",
 "Solo hay dos fichas, así que cada duda es de sí o no. Duo es un puzzle binario: poco que aprender y mucho que deducir.",
 ["Rellena el tablero con soles y lunas.","Cada fila y cada columna lleva la mitad de cada uno.","Nunca puede haber tres iguales seguidos, ni en horizontal ni en vertical."],
 [("Dos juntos piden contrarios","Si ves dos soles pegados, a cada lado va una luna."),
  ("El hueco entre dos iguales","Sol, hueco, sol: en medio va una luna. Es la jugada más fácil de pasar por alto."),
  ("Cuenta cada línea","En cuanto una fila tiene todos sus soles, el resto son lunas."),
  ("Alterna filas y columnas","Cada ficha nueva cambia dos líneas. Si te atascas en horizontal, gira la cabeza.")],
 [("¿Qué es un puzzle binario?","Un puzzle de lógica que se rellena con solo dos símbolos, con cantidades iguales por línea y sin tres seguidos."),("¿Es bueno para empezar?","Sí. Tiene tres reglas y las primeras fichas salen casi solas.")],None,["sextet-mini-sudoku-6x6","regal-puzzle-coronas","sonar-buscaminas-diario"]),
("contour-puzzle-lazo","Contour","➰","Puzzle del lazo (slitherlink): reglas y patrones útiles",
 "Traza un único lazo cerrado siguiendo los números. Reglas del slitherlink y los patrones que resuelven medio tablero.",
 "Un solo trazo que sale, da la vuelta y vuelve a su sitio. Los números dicen cuántos lados toca, y tú averiguas cuáles.",
 ["Une los puntos para formar un único lazo cerrado, sin cruces ni ramas.","Cada número dice cuántos de sus cuatro lados forman parte del lazo.","Marca con una cruz los lados que seguro no llevan línea."],
 [("Tacha los ceros","Un 0 no tiene ninguna línea alrededor. Pon sus cuatro cruces antes de nada."),
  ("Los treses en la esquina","Un 3 en una esquina del tablero lleva línea en los dos lados que forman esa esquina."),
  ("Dos treses pegados","Si dos 3 comparten un lado, ese lado lleva línea, y también los dos lados paralelos de los extremos."),
  ("De cada punto salen dos o ninguna","Si a un punto llega una línea, tiene que salir otra. Si ya tiene dos, tacha el resto.")],
 [("¿Qué es un slitherlink?","Un puzzle japonés de lógica en el que se dibuja un solo lazo cerrado a partir de números."),("¿Puede haber dos lazos?","No. Si un trozo se cierra antes de cumplir todos los números, hay que deshacerlo.")],None,["route-unir-numeros","atoll-puzzle-islas","sonar-buscaminas-diario"]),
("escala-escalera-de-palabras","Escala","🪜","Escalera de palabras: cambia una letra en cada paso",
 "Pasa de una palabra a otra cambiando una sola letra cada vez. Reglas de la escalera de palabras, un ejemplo y trucos en español.",
 "De CASA a MESA hay dos peldaños: CASA, MASA, MESA. A partir de ahí, la cosa se complica.",
 ["Empiezas en la palabra de arriba y tienes que llegar a la de abajo.","En cada peldaño cambias una sola letra.","Cada peldaño tiene que ser una palabra de verdad. Vale cualquier camino que llegue."],
 [("Compara las dos palabras","Mira qué letras coinciden ya. Esas, en principio, no las toques."),
  ("Sube y baja a la vez","Busca vecinas de la palabra final. Muchas veces los dos caminos se encuentran en medio."),
  ("Mueve las vocales","Cambiar una vocal suele dar otra palabra real: PASO, PESO, PISO, POSO, PUSO."),
  ("Da un rodeo si hace falta","A veces hay que cambiar una letra que ya estaba bien para poder seguir, y recuperarla después.")],
 [("¿Hay una única respuesta?","No. Cualquier camino de palabras válidas que llegue al final sirve."),("¿Todas las palabras tienen la misma longitud?","Sí, dentro de una misma escalera.")],None,["vault-palabra-del-dia","twine-sopa-de-letras","meld-fusionar-numeros"]),
("sonar-buscaminas-diario","Sonar","🛟","Buscaminas diario: reglas y patrones para no fallar",
 "Cómo jugar al buscaminas con lógica: qué significa cada número, el patrón 1-2-1 y cuándo abrir. Un tablero diario en Sonar.",
 "Un mar con minas y números que avisan. Sonar empieza con una zona ya abierta, para que el primer toque no dependa de la suerte.",
 ["Cada número dice cuántas minas hay alrededor, contando las diagonales.","Marca con una boya las casillas donde sabes que hay una mina.","Tienes 3 vidas. Abre todo lo seguro para terminar."],
 [("Cuando los números cuadran","Si un 2 toca exactamente dos casillas cerradas, las dos son minas."),
  ("Y cuando ya están cumplidos","Si un 1 ya tiene su boya al lado, el resto de sus vecinas se puede abrir."),
  ("El patrón 1-2-1","En una fila de números pegada a casillas cerradas, un 1-2-1 pone las minas frente a los unos. La del centro es segura."),
  ("Resta entre vecinos","Compara dos números que se tocan: lo que uno ve y el otro no suele decidir la casilla dudosa.")],
 [("¿Qué pasa si toco una mina?","Pierdes una de las tres vidas. Con tres fallos, se acaba la partida de ese día."),("¿Hay que tener suerte al empezar?","No. El tablero empieza con una zona abierta.")],None,["mosaic-nonograma-diario","duo-soles-y-lunas","contour-puzzle-lazo"]),
("convite-puzzle-invitados","Convite","🥂","Sentar a los invitados de una boda: el puzzle de lógica",
 "Coloca a cada invitado siguiendo las pistas y sin que nadie se enfade. Reglas de Convite y trucos para puzzles de pistas.",
 "Quien haya organizado una boda conoce este puzzle. Pepa no quiere estar junto a Pablo, y tú tienes que encajarlos a todos.",
 ["Los novios ya están sentados en la mesa central.","Sigue las pistas: «junto a», «enfrente de», «en la misma mesa»…","Cada mesa lleva 2 invitados de cada familia."],
 [("Empieza por quien menos opciones tiene","La pista más estricta es la que antes se resuelve. «Enfrente de la novia» vale más que «no está con Pablo»."),
  ("Junta las pistas de una misma persona","Si alguien sale en dos pistas, léelas a la vez. Suelen dejar una sola silla."),
  ("Cuenta las familias","Cuando una mesa ya tiene a dos de la novia, los que faltan son del novio."),
  ("Lo que no puede ser también cuenta","Tachar sillas imposibles es avanzar. Muchas veces la última que queda es la buena.")],
 [("¿Hay que probar al azar?","No hace falta. Las pistas bastan para llegar a la solución."),("¿Se parece a los acertijos de lógica clásicos?","Sí. Es la misma idea de cruzar pistas, sobre un plano de mesas en lugar de una tabla.")],None,["suspect-puzzle-misterio","regal-puzzle-coronas","sextet-mini-sudoku-6x6"]),
("focus-tabla-de-numeros","Focus","🎯","Tabla de Schulte: toca los números en orden",
 "Qué es una tabla de Schulte y cómo mejorar tu tiempo buscando números en orden. Una tabla nueva cada día en Focus.",
 "Números desordenados y un reloj. No hay nada que deducir: solo mirar bien y rápido.",
 ["Busca el 1 y tócalo.","Sigue en orden: 2, 3, 4… Si tocas uno que no toca, cuenta como fallo.","La tabla crece durante la semana: hasta 9 el lunes, hasta 16 a mitad de semana y hasta 25 el fin de semana."],
 [("Mira al centro","Mantén la vista cerca del medio y deja que los bordes entren solos. Recorrer fila a fila es más lento."),
  ("Ve uno por delante","Mientras el dedo va al 7, los ojos ya buscan el 8."),
  ("Fíjate en lo que encuentras de paso","Si ves el 12 buscando el 9, quédate con su sitio. Lo necesitarás enseguida."),
  ("Primero limpio, luego rápido","Un fallo también cuenta en tu resultado. Mejor dudar medio segundo que tocar el que no era.")],
 [("¿Qué es una tabla de Schulte?","Una cuadrícula con números desordenados que hay que localizar en orden. Se usa como ejercicio de búsqueda visual."),("¿Cuánto dura una partida?","Suele ser de las más cortas de FinGames.")],None,["meld-fusionar-numeros","sextet-mini-sudoku-6x6","route-unir-numeros"]),
("suspect-puzzle-misterio","Suspect","🕵️","Puzzle de misterio: descubre al culpable con lógica",
 "Coloca a cada sospechoso en el plano de la casa siguiendo las pistas y averigua quién estaba a solas con la víctima. Reglas y trucos.",
 "Una casa vista desde arriba, varios sospechosos y una víctima. Cuando todos están en su sitio, el culpable se delata.",
 ["Hay una persona por fila y una por columna.","Nadie puede estar encima de un mueble.","«Junto a» significa en una casilla pegada por un lado y en la misma sala.","El culpable es quien estaba a solas con la víctima en su sala."],
 [("Tacha los muebles","Antes de leer pistas, mira qué casillas quedan libres en cada fila y columna. Algunas líneas tienen muy pocas."),
  ("Coloca primero a quien tenga pista de mueble","«Junto a la tele» deja dos o tres casillas. «En la cocina» deja media sala."),
  ("Cada persona cierra dos líneas","Al colocar a alguien, tacha su fila y su columna. Es la misma idea que en un sudoku."),
  ("Usa el final como pista","En la sala de la víctima solo hay dos personas. Si ya cabe una tercera, algo está mal.")],
 [("¿Es un juego de miedo?","No. Es un puzzle de lógica con un plano, muebles y pistas escritas."),("¿Se puede resolver sin adivinar?","Sí. Las pistas llevan a una sola colocación.")],None,["convite-puzzle-invitados","regal-puzzle-coronas","nonet-sudoku-diario"]),
("nonet-sudoku-diario","Nonet","🔢","Sudoku diario: técnicas para resolverlo sin adivinar",
 "Reglas del sudoku de 9×9 y las técnicas que de verdad se usan: candidato único, posición única y parejas. Uno nuevo cada día.",
 "El de siempre: nueve filas, nueve columnas, nueve bloques. El mismo tablero para todo tu grupo, y a ver quién lo acaba antes.",
 ["Coloca del 1 al 9 en cada fila, columna y bloque de 3×3, sin repetir.","Las cifras de salida no se cambian.","Cada tablero tiene una única solución."],
 [("Posición única","Busca una cifra que en un bloque solo quepa en una casilla. Es la técnica que más avanza al principio."),
  ("Candidato único","Si a una casilla le has descartado ocho cifras por fila, columna y bloque, la novena va ahí."),
  ("Parejas","Si dos casillas de una línea solo admiten las mismas dos cifras, esas cifras no van en ninguna otra casilla de la línea."),
  ("Del bloque a la línea","Si en un bloque el 5 solo cabe en una fila, tacha el 5 del resto de esa fila.")],
 [("¿Hay que adivinar en un sudoku?","En uno bien hecho, no. Los de Nonet tienen una única solución."),("¿Por dónde empiezo?","Por las filas, columnas o bloques con más cifras puestas.")],"13-nonetGame",["sextet-mini-sudoku-6x6","regal-puzzle-coronas","duo-soles-y-lunas"]),
]
BY = {j[0]: j for j in J}
CORTO = {"regal":"Una corona por fila, columna y color","vault":"La palabra del día, en 6 intentos","sextet":"Mini sudoku de 6×6","mosaic":"Nonograma con dibujo sorpresa","route":"Un camino que lo llena todo","atoll":"Islas y mar, a lo nurikabe","plots":"Reparte el huerto en rectángulos","twine":"Sopa de letras sin letras de sobra","meld":"Funde gotas hasta dejar una","duo":"Soles y lunas a partes iguales","contour":"Un solo lazo cerrado","escala":"Una letra distinta en cada peldaño","sonar":"Buscaminas con lógica","convite":"Sienta a los invitados","focus":"Los números, en orden","suspect":"Descubre al culpable","nonet":"El sudoku clásico de 9×9"}
corto = lambda j: CORTO[j[1].lower()]
e = html.escape

def page(path, title, desc, body, ld, up):
    url = f"{BASE}/{path}/"
    lds = "".join(f'<script type="application/ld+json">{json.dumps(x, ensure_ascii=False)}</script>\n' for x in ld)
    out = f'''<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{e(title)} · FinGames</title>
<meta name="description" content="{e(desc)}">
<link rel="canonical" href="{url}">
<meta name="apple-itunes-app" content="app-id=6841857574">
<meta property="og:type" content="article"><meta property="og:locale" content="es_ES"><meta property="og:site_name" content="FinGames">
<meta property="og:title" content="{e(title)}"><meta property="og:description" content="{e(desc)}"><meta property="og:url" content="{url}">
<meta property="og:image" content="{BASE}/assets/og.png"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="{up}assets/icon.png"><link rel="apple-touch-icon" href="{up}assets/icon.png">
<link rel="stylesheet" href="{up}assets/web.css">
{lds}</head>
<body>
<header><div class="wrap"><a class="logo" href="{up}"><img src="{up}assets/icon.png" alt="" width="32" height="32">FinGames</a><nav><a href="{up}juegos/">Juegos</a><a href="{up}pasatiempos-diarios/">Pasatiempos diarios</a><a href="{up}jugar-en-familia-a-distancia/">Jugar en familia</a></nav></div></header>
<main class="wrap">
{body}
</main>
<footer><div class="wrap"><a href="{up}juegos/">Juegos</a><a href="{up}#soporte">Soporte</a><a href="{up}privacidad">Privacidad</a><a href="{up}borrar-cuenta">Borrar cuenta</a>© 2026 FinBoard S.L.</div></footer>
</body>
</html>
'''
    f = R / path / "index.html"; f.parent.mkdir(parents=True, exist_ok=True); f.write_text(out)

def crumbs(*items):
    return {"@context":"https://schema.org","@type":"BreadcrumbList","itemListElement":[{"@type":"ListItem","position":i,"name":n,"item":f"{BASE}/{p}"} for i,(n,p) in enumerate(items,1)]}

def cta(t, p):
    return f'''<aside class="cta-box"><div><h2>{t}</h2><p>{p}</p></div><div class="btns"><a class="btn" href="{IOS}">App Store</a><a class="btn alt" href="{e(AND)}">Google Play</a></div></aside>'''

def cards(slugs, up):
    return '<ul class="grid">' + "".join(f'<li><a class="card" href="{up}juegos/{s}/"><span class="em" aria-hidden="true">{BY[s][2]}</span><b>{BY[s][1]}</b><span>{corto(BY[s])}</span></a></li>' for s in slugs) + '</ul>'

for slug, n, em, t, d, lead, reglas, trucos, faq, cap, rel in J:
    fig = f'<img class="shot" src="../../assets/juegos/{cap}.webp" alt="Partida de {n} en FinGames" width="440" height="956" loading="lazy">' if cap else ""
    abre = "Está abierto desde el primer día." if n in ("Regal", "Vault", "Sextet", "Mosaic") else "Se abre jugando: empiezas con cuatro juegos y vas desbloqueando el resto según los días que juegas."
    body = f'''<p class="migas"><a href="../">Juegos</a> › {n}</p>
<article class="{'con' if cap else 'sin'}-captura"><div>
<h1>{e(t)}</h1>
<p class="lead">{e(lead)}</p>
<h2>Cómo se juega</h2>
<ol>{"".join(f"<li>{e(x)}</li>" for x in reglas)}</ol>
<h2>Trucos para resolverlo</h2>
{"".join(f"<h3>{e(a)}</h3><p>{e(b)}</p>" for a, b in trucos)}
<h2>Preguntas frecuentes</h2>
{"".join(f"<h3>{e(a)}</h3><p>{e(b)}</p>" for a, b in faq)}
</div>{fig}</article>
{cta(f"{em} Un {n} nuevo cada día", f"El mismo tablero para ti y para los tuyos, con ranking de grupo y sin anuncios. {abre}")}
<h2>Si te gusta {n}, prueba también</h2>
{cards(rel, "../../")}'''
    page(f"juegos/{slug}", t, d, body, [crumbs(("FinGames",""),("Juegos","juegos/"),(n,f"juegos/{slug}/")),
        {"@context":"https://schema.org","@type":"FAQPage","mainEntity":[{"@type":"Question","name":a,"acceptedAnswer":{"@type":"Answer","text":b}} for a,b in faq]}], "../../")

grupos = [("De números",["sextet-mini-sudoku-6x6","nonet-sudoku-diario","meld-fusionar-numeros","focus-tabla-de-numeros"]),
 ("De palabras",["vault-palabra-del-dia","twine-sopa-de-letras","escala-escalera-de-palabras"]),
 ("De lógica visual",["regal-puzzle-coronas","mosaic-nonograma-diario","atoll-puzzle-islas","plots-puzzle-rectangulos","duo-soles-y-lunas","sonar-buscaminas-diario"]),
 ("De trazar caminos",["route-unir-numeros","contour-puzzle-lazo"]),("De pistas",["suspect-puzzle-misterio","convite-puzzle-invitados"])]
assert sorted(s for _, g in grupos for s in g) == sorted(BY)
secs = lambda up: "".join(f"<h2>{g}</h2>{cards(s, up)}" for g, s in grupos)
page("juegos","Juegos de lógica y palabras: reglas y trucos","Las reglas y los trucos de los 17 juegos de FinGames: coronas, sudoku, nonogramas, la palabra del día, buscaminas y más.",
 f'''<h1>Juegos de lógica y palabras</h1>
<p class="lead">Diecisiete juegos, un tablero nuevo al día de cada uno y el mismo para todo el mundo. Aquí tienes las reglas y los trucos.</p>
{secs("../")}
{cta("Juega con los tuyos","Empiezas con Regal, Vault, Sextet y Mosaic, y vas abriendo los demás según los días que juegas. Sin anuncios y sin cuenta para empezar.")}''',
 [crumbs(("FinGames",""),("Juegos","juegos/")),{"@context":"https://schema.org","@type":"ItemList","itemListElement":[{"@type":"ListItem","position":i,"name":j[1],"url":f"{BASE}/juegos/{j[0]}/"} for i,j in enumerate(J,1)]}],"../")

page("pasatiempos-diarios","Pasatiempos diarios: cuál elegir según el rato que tengas","Guía de pasatiempos diarios en español: lógica, números y palabras. Qué tipo te va más y cómo convertirlo en una costumbre que dure.",
 f'''<h1>Pasatiempos diarios: cuál elegir</h1>
<p class="lead">Un pasatiempo diario tiene una ventaja sobre los juegos sin fin: se acaba. Lo resuelves, lo comentas y hasta mañana.</p>
<h2>Si tienes dos minutos</h2>
<p>Busca algo que no te obligue a planificar. La <a href="../juegos/focus-tabla-de-numeros/">tabla de números</a> es pura vista, y la <a href="../juegos/vault-palabra-del-dia/">palabra del día</a> se juega entre parada y parada.</p>
<h2>Si tienes un café por delante</h2>
<p>El <a href="../juegos/sextet-mini-sudoku-6x6/">mini sudoku de 6×6</a>, los <a href="../juegos/duo-soles-y-lunas/">soles y lunas</a> o el <a href="../juegos/regal-puzzle-coronas/">puzzle de las coronas</a> dan para pensar un poco y terminar antes que la taza.</p>
<h2>Si quieres sentarte con calma</h2>
<p>Un <a href="../juegos/mosaic-nonograma-diario/">nonograma</a>, un <a href="../juegos/contour-puzzle-lazo/">lazo</a> o el <a href="../juegos/nonet-sudoku-diario/">sudoku de 9×9</a> piden más paciencia, sobre todo en los tableros grandes del fin de semana.</p>
<h2>Cómo mantener la costumbre</h2>
<ul><li><b>Átalo a algo que ya haces.</b> El desayuno, el metro o el rato de después de comer.</li><li><b>Empieza por uno.</b> Añadir otro es fácil; mantener cinco desde el primer día, no.</li><li><b>Cuéntaselo a alguien.</b> Jugar al mismo tablero que tu hermana anima más que cualquier aviso del móvil.</li></ul>
<h2>Todos los juegos</h2>
{cards([j[0] for j in J], "../")}
{cta("Tu pasatiempo de hoy ya está listo","Un tablero nuevo cada día, el mismo para todos. Sin anuncios y sin cuenta para empezar.")}''',
 [crumbs(("FinGames",""),("Pasatiempos diarios","pasatiempos-diarios/"))],"../")

page("jugar-en-familia-a-distancia","Juegos para jugar en familia a distancia, cada uno en su móvil","Ideas para jugar con la familia cuando cada uno está en una ciudad: retos diarios, reglas de la casa y cómo montar un grupo en FinGames.",
 f'''<h1>Jugar en familia a distancia</h1>
<p class="lead">Coincidir todos a la misma hora es lo difícil. Un reto diario lo resuelve: cada uno juega cuando puede, y el pique dura todo el día.</p>
<h2>Por qué funciona un reto al día</h2>
<p>Todos tenéis el mismo tablero, así que la comparación es justa. Dura unos minutos, no hay que quedar y da tema de conversación en el chat de siempre.</p>
<h2>Cómo montarlo en FinGames</h2>
<ol><li>Descarga la app y juega el primer tablero. No hace falta cuenta.</li><li>Entra con Apple o Google y crea un grupo en «Tus grupos».</li><li>Manda el código al chat de la familia. Quien lo recibe pulsa «Unirme» y lo pega.</li><li>Jugad cada día. El ranking se actualiza con cada resultado.</li></ol>
<p>Da igual que unos tengan iPhone y otros Android: el grupo es el mismo.</p>
<h2>Reglas de la casa que dan juego</h2>
<ul><li><b>El último del domingo elige.</b> Restaurante, película o a quién le toca llamar a la abuela.</li><li><b>Días sin pistas.</b> Acordad que los viernes no valen ayudas.</li><li><b>Equipos por generaciones.</b> Primos contra tíos, sumando los puntos de la semana.</li></ul>
<h2>Para empezar, estos cuatro</h2>
{cards(["regal-puzzle-coronas","vault-palabra-del-dia","sextet-mini-sudoku-6x6","mosaic-nonograma-diario"],"../")}
{cta("Crea el grupo de tu familia","Un código y ya estáis todos jugando a lo mismo, en iPhone y Android.")}''',
 [crumbs(("FinGames",""),("Jugar en familia a distancia","jugar-en-familia-a-distancia/"))],"../")

urls = ["","juegos/","pasatiempos-diarios/","jugar-en-familia-a-distancia/"] + [f"juegos/{j[0]}/" for j in J]
(R/"sitemap.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + "".join(f"<url><loc>{BASE}/{u}</loc></url>\n" for u in urls) + "</urlset>\n")
(R/"robots.txt").write_text(f"User-agent: *\nAllow: /\n\nSitemap: {BASE}/sitemap.xml\n")

# Portada: solo se toca lo que va entre las marcas de index.html.
p = R/"index.html"; s = p.read_text(); a, b = "<!-- juegos:inicio -->", "<!-- juegos:fin -->"
i, k = s.index(a) + len(a), s.index(b)
top = ["regal-puzzle-coronas","vault-palabra-del-dia","sextet-mini-sudoku-6x6","mosaic-nonograma-diario","route-unir-numeros","atoll-puzzle-islas"]
p.write_text(s[:i] + '\n  <section class="juegos"><h2>Los juegos</h2>\n' + cards(top, "") + '\n  <p><a href="juegos/">Ver los 17 juegos, con reglas y trucos</a></p></section>\n  ' + s[k:])
for j in J: assert len(j[4]) <= 160, (j[1], len(j[4]))
print(len(urls), "páginas")
