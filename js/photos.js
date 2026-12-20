/*
  photos.js - the list of photos shown in the gallery, in display order.

  To add a photo:
    1. Put the full-size JPEG in assets/photos/originals/ (not committed)
    2. Run: ./tools/optimise-photos.sh   (makes full/ and thumb/ versions)
    3. Add a line below with the same file name.

  category: "birds" or "mammals"
  place:    park or area only; never exact locations for sensitive species
  Species names were guessed from Instagram thumbnails, so check each one.
*/
const PHOTOS = [
  { file: "kingfisher-flight.jpg",     species: "Common Kingfisher",          sci: "Alcedo atthis",            category: "birds",   place: "" },
  { file: "darters-fighting.jpg",      species: "Oriental Darter",            sci: "Anhinga melanogaster",     category: "birds",   place: "" },
  { file: "flameback.jpg",             species: "Flameback Woodpecker",       sci: "",                         category: "birds",   place: "" },
  { file: "myna-bathing.jpg",          species: "Common Myna",                sci: "Acridotheres tristis",     category: "birds",   place: "" },
  { file: "leopard.jpg",               species: "Sri Lankan Leopard",         sci: "Panthera pardus kotiya",   category: "mammals", place: "Wilpattu" },
  { file: "swamphen-wings.jpg",        species: "Grey-headed Swamphen",       sci: "Porphyrio poliocephalus",  category: "birds",   place: "" },
  { file: "sloth-bear.jpg",            species: "Sri Lankan Sloth Bear",      sci: "Melursus ursinus inornatus", category: "mammals", place: "" },
  { file: "darter-fish.jpg",           species: "Oriental Darter with catch", sci: "Anhinga melanogaster",     category: "birds",   place: "" },
  { file: "elephant.jpg",              species: "Sri Lankan Elephant",        sci: "Elephas maximus maximus",  category: "mammals", place: "" },
  { file: "jacana.jpg",                species: "Pheasant-tailed Jacana",     sci: "Hydrophasianus chirurgus", category: "birds",   place: "" },
  { file: "bee-eater.jpg",             species: "Blue-tailed Bee-eater",      sci: "Merops philippinus",       category: "birds",   place: "" },
  { file: "sambar.jpg",                species: "Sambar Deer",                sci: "Rusa unicolor",            category: "mammals", place: "" },
  { file: "serpent-eagle.jpg",         species: "Crested Serpent Eagle",      sci: "Spilornis cheela",         category: "birds",   place: "" },
  { file: "parakeet.jpg",              species: "Rose-ringed Parakeet",       sci: "Psittacula krameri",       category: "birds",   place: "" },
  { file: "shama.jpg",                 species: "White-rumped Shama",         sci: "Copsychus malabaricus",    category: "birds",   place: "" },
  { file: "langur.jpg",                species: "Tufted Grey Langur",         sci: "Semnopithecus priam",      category: "mammals", place: "Yala" },
  { file: "waterhen.jpg",              species: "White-breasted Waterhen",    sci: "Amaurornis phoenicurus",   category: "birds",   place: "" },
  { file: "little-grebe.jpg",          species: "Little Grebe",               sci: "Tachybaptus ruficollis",   category: "birds",   place: "" },
  { file: "sunbird.jpg",               species: "Purple-rumped Sunbird",      sci: "Leptocoma zeylonica",      category: "birds",   place: "" },
  { file: "little-cormorant.jpg",      species: "Little Cormorant",           sci: "Microcarbo niger",         category: "birds",   place: "" },
  { file: "prinia.jpg",                species: "Plain Prinia",               sci: "Prinia inornata",          category: "birds",   place: "" },
  { file: "kingfisher-wings.jpg",      species: "Stork-billed Kingfisher",    sci: "Pelargopsis capensis",     category: "birds",   place: "" },
];
