// Doce palabras por tema, de tres a diez letras, para que la rejilla se quede en 10 × 10 y la letra salga grande.
const lista = texto => texto.split(' ');

export const TEMAS = {
  es: [
    { id: 'cocina', nombre: 'En la cocina', palabras: lista('sartén cazuela cuchara tenedor cuchillo delantal horno plato vaso jarra colador nevera') },
    { id: 'fruta', nombre: 'Fruta fresca', palabras: lista('manzana naranja plátano cereza melón sandía ciruela limón fresa granada piña uva') },
    { id: 'huerto', nombre: 'En el huerto', palabras: lista('tomate lechuga pimiento cebolla zanahoria calabaza pepino judía patata ajo riego azada') },
    { id: 'animales', nombre: 'Animales de granja', palabras: lista('gallina caballo oveja conejo vaca burro pato cabra gallo pavo yegua ternero') },
    { id: 'playa', nombre: 'Un día de playa', palabras: lista('arena sombrilla toalla bañador concha marea castillo gaviota barca faro ola cubo') },
    { id: 'costura', nombre: 'El costurero', palabras: lista('aguja hilo dedal botón tijeras alfiler cinta patrón lana ganchillo cremallera tela') },
    { id: 'monte', nombre: 'Paseo por el monte', palabras: lista('sendero pino encina arroyo mochila romero tomillo seta bastón refugio cumbre nube') },
    { id: 'musica', nombre: 'Música en casa', palabras: lista('guitarra piano violín tambor flauta canción bolero coro disco radio zarzuela ritmo') },
    { id: 'oficios', nombre: 'Oficios', palabras: lista('panadero cartero pescador modista albañil pintor maestra pastor herrero jardinera librero médica') },
    { id: 'desayuno', nombre: 'El desayuno', palabras: lista('café tostada mermelada leche galleta zumo bollo miel churro bizcocho azúcar aceite') },
    { id: 'jardin', nombre: 'Flores y jardín', palabras: lista('rosa clavel geranio margarita tulipán jazmín maceta regadera abeja hoja lirio dalia') },
    { id: 'viaje', nombre: 'De viaje', palabras: lista('maleta tren billete estación hotel mapa avión autobús postal paisaje puerto recuerdo') },
  ],
  en: [
    { id: 'cocina', nombre: 'In the kitchen', palabras: lista('kettle spoon fork knife apron oven plate cup jug whisk fridge toaster') },
    { id: 'fruta', nombre: 'Fresh fruit', palabras: lista('apple orange banana cherry melon peach plum lemon strawberry grape pear fig') },
    { id: 'huerto', nombre: 'Vegetable patch', palabras: lista('tomato lettuce pepper onion carrot pumpkin cucumber bean potato garlic spade leek') },
    { id: 'animales', nombre: 'On the farm', palabras: lista('hen horse sheep rabbit cow donkey duck goat rooster turkey pig lamb') },
    { id: 'playa', nombre: 'A day at the beach', palabras: lista('sand umbrella towel swimsuit shell tide castle seagull boat lighthouse wave bucket') },
    { id: 'costura', nombre: 'The sewing box', palabras: lista('needle thread thimble button scissors pin ribbon pattern wool crochet zipper fabric') },
    { id: 'monte', nombre: 'A walk in the woods', palabras: lista('path pine oak stream backpack rosemary thyme mushroom cabin bridge cloud fern') },
    { id: 'musica', nombre: 'Music at home', palabras: lista('guitar piano violin drum flute song waltz choir record radio trumpet rhythm') },
    { id: 'oficios', nombre: 'Jobs', palabras: lista('baker sailor fisherman tailor mason painter teacher shepherd florist librarian doctor nurse') },
    { id: 'desayuno', nombre: 'Breakfast', palabras: lista('coffee toast jam milk cookie juice muffin honey cereal pancake sugar butter') },
    { id: 'jardin', nombre: 'In the garden', palabras: lista('rose carnation geranium daisy tulip jasmine vase bee leaf lily dahlia petal') },
    { id: 'viaje', nombre: 'On a trip', palabras: lista('suitcase train ticket station hotel map airplane bus postcard landscape harbor souvenir') },
  ],
};
