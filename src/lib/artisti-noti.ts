// Generi e provenienza di artisti molto ascoltati. Servono perché Spotify, per le app nuove,
// spesso non restituisce più i generi degli artisti. Formato: "Nome|generi separati da virgola".
// Il paese è un genere speciale: "usa", "canadian", "italian", "uk", "french", "spanish", "latin", ecc.

const DATI = `
Travis Scott|hip hop,rap,trap,houston rap,usa
Drake|hip hop,rap,trap,r&b,canadian
Kanye West|hip hop,rap,chicago rap,usa
Ye|hip hop,rap,chicago rap,usa
Kendrick Lamar|hip hop,rap,west coast rap,conscious hip hop,usa
J. Cole|hip hop,rap,conscious hip hop,usa
Playboi Carti|hip hop,rap,trap,rage,atl hip hop,usa
Future|hip hop,rap,trap,atl hip hop,usa
Young Thug|hip hop,rap,trap,atl hip hop,usa
Gunna|hip hop,rap,trap,atl hip hop,usa
Lil Baby|hip hop,rap,trap,atl hip hop,usa
21 Savage|hip hop,rap,trap,atl hip hop,usa
Metro Boomin|hip hop,rap,trap,atl hip hop,usa
Don Toliver|hip hop,rap,trap,r&b,houston rap,usa
Ken Carson|hip hop,rap,trap,rage,usa
Destroy Lonely|hip hop,rap,trap,rage,usa
Lil Uzi Vert|hip hop,rap,trap,emo rap,usa
XXXTENTACION|hip hop,rap,emo rap,trap,usa
Juice WRLD|hip hop,rap,emo rap,usa
Lil Peep|hip hop,emo rap,usa
Tory Lanez|hip hop,rap,r&b,canadian
The Weeknd|r&b,pop,canadian
PARTYNEXTDOOR|r&b,hip hop,canadian
Eminem|hip hop,rap,detroit hip hop,usa
50 Cent|hip hop,rap,east coast hip hop,gangster rap,usa
Dr. Dre|hip hop,rap,west coast rap,g funk,usa
Snoop Dogg|hip hop,rap,west coast rap,g funk,usa
2Pac|hip hop,rap,west coast rap,gangster rap,usa
The Notorious B.I.G.|hip hop,rap,east coast hip hop,usa
Nas|hip hop,rap,east coast hip hop,usa
JAY-Z|hip hop,rap,east coast hip hop,usa
Wu-Tang Clan|hip hop,rap,east coast hip hop,usa
A$AP Rocky|hip hop,rap,east coast hip hop,trap,usa
A$AP Ferg|hip hop,rap,trap,usa
Pop Smoke|hip hop,rap,drill,brooklyn drill,usa
Lil Wayne|hip hop,rap,trap,new orleans rap,usa
Nicki Minaj|hip hop,rap,pop,usa
Cardi B|hip hop,rap,usa
Megan Thee Stallion|hip hop,rap,houston rap,usa
Post Malone|hip hop,pop,rap,usa
Tyler, The Creator|hip hop,rap,alternative hip hop,usa
Frank Ocean|r&b,alternative r&b,usa
SZA|r&b,pop,usa
Childish Gambino|hip hop,r&b,usa
Mac Miller|hip hop,rap,usa
Kid Cudi|hip hop,rap,usa
Lil Durk|hip hop,rap,drill,chicago drill,usa
Chief Keef|hip hop,rap,drill,chicago drill,usa
Polo G|hip hop,rap,drill,usa
NBA YoungBoy|hip hop,rap,trap,usa
YoungBoy Never Broke Again|hip hop,rap,trap,usa
Roddy Ricch|hip hop,rap,usa
DaBaby|hip hop,rap,usa
Lil Nas X|hip hop,pop,usa
Jack Harlow|hip hop,rap,usa
Offset|hip hop,rap,trap,atl hip hop,usa
Quavo|hip hop,rap,trap,atl hip hop,usa
Migos|hip hop,rap,trap,atl hip hop,usa
Takeoff|hip hop,rap,trap,atl hip hop,usa
Gucci Mane|hip hop,rap,trap,atl hip hop,usa
Young Nudy|hip hop,rap,trap,usa
Yeat|hip hop,rap,trap,rage,usa
Lil Tecca|hip hop,rap,usa
Trippie Redd|hip hop,rap,emo rap,usa
Rod Wave|hip hop,rap,usa
Kodak Black|hip hop,rap,trap,florida rap,usa
Ski Mask the Slump God|hip hop,rap,florida rap,usa
Denzel Curry|hip hop,rap,florida rap,usa
$uicideboy$|hip hop,rap,trap,phonk,usa
Baby Keem|hip hop,rap,usa
Swae Lee|hip hop,r&b,usa
Rae Sremmurd|hip hop,rap,trap,usa
Bryson Tiller|r&b,hip hop,usa
Chris Brown|r&b,hip hop,pop,usa
Usher|r&b,pop,usa
Ty Dolla $ign|r&b,hip hop,usa
Summer Walker|r&b,usa
Brent Faiyaz|r&b,usa
Daniel Caesar|r&b,canadian
6LACK|r&b,hip hop,usa
Kehlani|r&b,usa
Beyoncé|r&b,pop,usa
Rihanna|pop,r&b,usa
Ariana Grande|pop,r&b,usa
Billie Eilish|pop,indie pop,usa
Taylor Swift|pop,usa
Olivia Rodrigo|pop,pop rock,usa
Dua Lipa|pop,dance pop,uk
Ed Sheeran|pop,uk
Harry Styles|pop,uk
Doja Cat|pop,hip hop,usa
Bruno Mars|pop,funk,r&b,usa
Justin Bieber|pop,canadian
Lady Gaga|pop,dance pop,usa
Katy Perry|pop,usa
Miley Cyrus|pop,usa
Sabrina Carpenter|pop,usa
Imagine Dragons|pop rock,rock,usa
Coldplay|pop rock,rock,uk
Maroon 5|pop,pop rock,usa
OneRepublic|pop rock,usa
Linkin Park|rock,nu metal,alternative rock,metal,usa
Eminem & Linkin Park|rock,hip hop,usa
Metallica|metal,rock,usa
AC/DC|rock,hard rock,classic rock
Queen|rock,classic rock,uk
Nirvana|rock,grunge,alternative rock,usa
Red Hot Chili Peppers|rock,funk rock,alternative rock,usa
Foo Fighters|rock,alternative rock,usa
Arctic Monkeys|rock,indie rock,uk
The Killers|rock,indie rock,usa
Green Day|rock,punk,pop punk,usa
Blink-182|rock,punk,pop punk,usa
System Of A Down|metal,rock,nu metal,usa
Slipknot|metal,nu metal,usa
Rage Against The Machine|rock,metal,alternative rock,usa
Guns N' Roses|rock,hard rock,classic rock,usa
Bon Jovi|rock,classic rock,usa
The Beatles|rock,classic rock,uk
Pink Floyd|rock,classic rock,uk
Led Zeppelin|rock,hard rock,classic rock,uk
The Rolling Stones|rock,classic rock,uk
Oasis|rock,britpop,uk
Radiohead|rock,alternative rock,uk
Muse|rock,alternative rock,uk
Måneskin|rock,italian
Avicii|edm,house,dance,pop
Calvin Harris|edm,house,dance pop,uk
David Guetta|edm,house,dance pop,french
Martin Garrix|edm,house,dance
Tiësto|edm,house,trance,dance
Swedish House Mafia|edm,house
Skrillex|edm,dubstep,usa
Marshmello|edm,dance pop,usa
The Chainsmokers|edm,pop,usa
Kygo|edm,tropical house,dance
Alan Walker|edm,dance
Daft Punk|electro,house,dance,french
Fred again..|house,edm,uk
Fisher|tech house,house
Peggy Gou|house,techno
Bad Bunny|reggaeton,latin,trap latino,latin
J Balvin|reggaeton,latin
Karol G|reggaeton,latin
Feid|reggaeton,latin
Rauw Alejandro|reggaeton,latin
Anuel AA|reggaeton,trap latino,latin
Ozuna|reggaeton,latin
Daddy Yankee|reggaeton,latin
Myke Towers|reggaeton,latin
Quevedo|reggaeton,latin,spanish
Rosalía|latin,pop,spanish
Shakira|latin,pop
Central Cee|hip hop,rap,uk drill,drill,uk
Dave|hip hop,rap,uk hip hop,uk
Stormzy|hip hop,grime,uk hip hop,uk
Skepta|hip hop,grime,uk
Headie One|hip hop,uk drill,drill,uk
Burna Boy|afrobeats,afro,african
Wizkid|afrobeats,afro,african
Rema|afrobeats,afro,african
Tems|afrobeats,r&b,african
Marracash|italian hip hop,rap italiano,hip hop,italian
Salmo|italian hip hop,rap italiano,hip hop,italian
Guè|italian hip hop,rap italiano,hip hop,italian
Gué Pequeno|italian hip hop,rap italiano,hip hop,italian
Sfera Ebbasta|italian hip hop,trap italiana,hip hop,trap,italian
Lazza|italian hip hop,rap italiano,hip hop,italian
Geolier|italian hip hop,rap napoletano,hip hop,italian
Shiva|italian hip hop,trap italiana,hip hop,trap,italian
Tedua|italian hip hop,rap italiano,hip hop,italian
Ghali|italian hip hop,rap italiano,hip hop,italian
Capo Plaza|italian hip hop,trap italiana,hip hop,trap,italian
Rondodasosa|italian hip hop,drill italiana,drill,hip hop,italian
Baby Gang|italian hip hop,drill italiana,drill,hip hop,italian
Simba La Rue|italian hip hop,drill italiana,drill,hip hop,italian
Anna|italian hip hop,pop,italian
Paky|italian hip hop,drill italiana,drill,hip hop,italian
Ernia|italian hip hop,rap italiano,hip hop,italian
Madame|italian hip hop,pop,italian
Fabri Fibra|italian hip hop,rap italiano,hip hop,italian
Club Dogo|italian hip hop,rap italiano,hip hop,italian
Noyz Narcos|italian hip hop,rap italiano,hip hop,italian
Night Skinny|italian hip hop,hip hop,italian
Rkomi|italian hip hop,pop,italian
Tony Effe|italian hip hop,trap italiana,trap,italian
Dark Polo Gang|italian hip hop,trap italiana,trap,italian
Mahmood|pop,italian pop,italian
Blanco|pop,italian pop,italian
Ultimo|pop,italian pop,cantautorato,italian
Elodie|pop,italian pop,italian
Annalisa|pop,italian pop,italian
Tananai|pop,italian pop,italian
Olly|pop,italian pop,italian
Vasco Rossi|rock,italian rock,italian
Ligabue|rock,italian rock,italian
Jovanotti|pop,italian pop,italian
Cesare Cremonini|pop,italian pop,cantautorato,italian
Tiziano Ferro|pop,italian pop,italian
Eros Ramazzotti|pop,italian pop,italian
Laura Pausini|pop,italian pop,italian
Lucio Dalla|cantautorato,italian
Lucio Battisti|cantautorato,italian
Fabrizio De André|cantautorato,italian
Pinguini Tattici Nucleari|pop,indie,italian pop,italian
Thasup|italian hip hop,pop,italian
tha Supreme|italian hip hop,pop,italian
Calcutta|indie,italian indie,cantautorato,italian
Coez|italian hip hop,pop,italian
Gazzelle|indie,italian indie,italian
Articolo 31|italian hip hop,hip hop,italian
Gemitaiz|italian hip hop,rap italiano,hip hop,italian
Madman|italian hip hop,rap italiano,hip hop,italian
Mr. Rain|pop,italian hip hop,italian
Stromae|pop,electro,belgian
Disclosure|house,electronic,uk
Kaytranada|house,electronic,r&b,canadian
Flume|electronic,future bass
ODESZA|electronic,chillwave,usa
Porter Robinson|electronic,edm,usa
Madeon|electronic,electro house,french
Justice|electro,french
Deadmau5|edm,progressive house,electro house,canadian
Zedd|edm,dance pop
Diplo|edm,electronic,usa
Major Lazer|edm,dancehall,electronic,usa
Kavinsky|electro,synthwave,french
The Prodigy|electronic,big beat,uk
The Chemical Brothers|electronic,big beat,uk
Chase & Status|drum and bass,electronic,uk
Pendulum|drum and bass,electronic
Rüfüs Du Sol|electronic,house
Bicep|electronic,house,uk
Four Tet|electronic,house,uk
Jamie xx|electronic,house,uk
John Summit|tech house,house,usa
Meduza|house,edm,italian
Benny Benassi|electro house,edm,italian
Gigi D'Agostino|italo dance,edm,italian
Eiffel 65|eurodance,edm,italian
Anyma|techno,melodic techno,italian
Mochakk|tech house,house
Boris Brejcha|techno,minimal techno
Charlotte de Witte|techno,belgian
Amelie Lens|techno,belgian
Nujabes|lo-fi,jazz hip hop
J Dilla|hip hop,lo-fi,jazz hip hop,usa
Idealism|lo-fi,chillhop
Jinsang|lo-fi,chillhop
Tomppabeats|lo-fi,chillhop
potsu|lo-fi,chillhop
Kupla|lo-fi,chillhop
Mndsgn|lo-fi,beats,usa
PNL|hip hop,rap francais,french
Ninho|hip hop,rap francais,french
Jul|hip hop,rap francais,french
Norah Jones|jazz,soul,usa
Frank Sinatra|jazz,swing,usa
Miles Davis|jazz,usa
Ludovico Einaudi|classical,neoclassical,piano,italian
Hans Zimmer|soundtrack,classical
Lofi Girl|lo-fi,chill
`;

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9$]/g, "");

const MAPPA = new Map<string, string[]>(
  DATI.trim()
    .split("\n")
    .map((r) => r.split("|"))
    .filter((p) => p.length === 2)
    .map(([nome, generi]) => [
      norm(nome),
      generi.split(",").map((g) => g.trim()),
    ]),
);

export function generiNoti(nomeArtista: string): string[] | undefined {
  return MAPPA.get(norm(nomeArtista));
}

/** Tutti gli artisti dell'elenco, con i loro generi. */
export function artistiNoti(): { nome: string; generi: string[] }[] {
  return DATI.trim()
    .split("\n")
    .map((r) => r.split("|"))
    .filter((p) => p.length === 2)
    .map(([nome, generi]) => ({
      nome,
      generi: generi.split(",").map((g) => g.trim()),
    }));
}
