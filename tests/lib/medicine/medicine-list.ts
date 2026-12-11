/**
 * Test data: real medicine names, used only to test BiLuna Medicine's checks. Generic names are from the WHO Model
 * List of Essential Medicines (by memory, not an official copy); brands are common in Bangladesh, with their usual
 * active ingredients. Not medical information and never shown to patients.
 */
export { GENERICS } from '@/lib/medicine/generics'

/** Common brands in Bangladesh and their usual active ingredients. */
export const BD_BRANDS: [brand: string, ingredient: string][] = `
Napa=paracetamol|Napa Extra=paracetamol + caffeine|Napa Extend=paracetamol|Ace=paracetamol|Ace Plus=paracetamol + caffeine|Renova=paracetamol|Fast=paracetamol|Xpa=paracetamol|Tamen=paracetamol|
Seclo=omeprazole|Losectil=omeprazole|Omenix=omeprazole|Maxpro=esomeprazole|Sergel=esomeprazole|Nexum=esomeprazole|Esonix=esomeprazole|Pantonix=pantoprazole|Pantobex=pantoprazole|Finix=rabeprazole|Rabe=rabeprazole|Opton=lansoprazole|Dexilant=dexlansoprazole|Neotack=ranitidine|Famotack=famotidine|
Fexo=fexofenadine|Telfast=fexofenadine|Fenadin=fexofenadine|Alatrol=cetirizine|Atrizin=cetirizine|Histacin=chlorpheniramine|Deslor=desloratadine|Rupa=rupatadine|Bilast=bilastine|Monas=montelukast|Montene=montelukast|Odmon=montelukast|Lukast=montelukast|Levocet=levocetirizine|
Azithrocin=azithromycin|Zimax=azithromycin|Tridosil=azithromycin|Azin=azithromycin|Ciprocin=ciprofloxacin|Neofloxin=ciprofloxacin|Flontin=ciprofloxacin|Levox=levofloxacin|Leflox=levofloxacin|Moxacil=amoxicillin|Tycil=amoxicillin|Fimoxyl=amoxicillin|Moxaclav=amoxicillin + clavulanic acid|Fimoxyl CV=amoxicillin + clavulanic acid|Cef-3=cefixime|Triocim=cefixime|Roxim=cefuroxime|Kilbac=cefuroxime|Cefotil=cefuroxime|Ceftron=ceftriaxone|Axetil=cefuroxime|Flucloxin=flucloxacillin|Fluclox=flucloxacillin|Doxicap=doxycycline|Clindacin=clindamycin|
Flagyl=metronidazole|Amodis=metronidazole|Metryl=metronidazole|Filmet=metronidazole|Nitazox=nitazoxanide|Ermox=mebendazole|Alben=albendazole|Almex=albendazole|Fluconal=fluconazole|Flugal=fluconazole|Imidazol=clotrimazole|
Comet=metformin|Glucomet=metformin|Diamicron=gliclazide|Secrin=glimepiride|Glipita=sitagliptin|Linagliptin=linagliptin|Trajenta=linagliptin|Galvus=vildagliptin|Empa=empagliflozin|Jardiance=empagliflozin|Insulatard=insulin intermediate-acting|Mixtard=insulin|
Osartil=losartan|Angilock=losartan|Losacar=losartan|Amdocal=amlodipine|Camlodin=amlodipine|Bizoran=amlodipine + olmesartan|Olmesan=olmesartan|Telma=telmisartan|Bisocor=bisoprolol|Concor=bisoprolol|Tenoren=atenolol|Carvista=carvedilol|Lasix=furosemide|Fusid=furosemide|Spirono=spironolactone|Ecosprin=aspirin|Clopid=clopidogrel|Anclog=clopidogrel|Atova=atorvastatin|Lipitor=atorvastatin|Rosuva=rosuvastatin|Rovast=rosuvastatin|Nidocard=glyceryl trinitrate|Warin=warfarin|
Rivotril=clonazepam|Disopan=clonazepam|Sedil=diazepam|Bromazep=bromazepam|Xanax=alprazolam|Deanxit=flupentixol + melitracen|Sertra=sertraline|Prodep=fluoxetine|Duloxen=duloxetine|Gaba=gabapentin|Nuroli=pregabalin|Lyrica=pregabalin|Neuro B=thiamine + pyridoxine + cyanocobalamin|Nervalin=pregabalin|
Ostocal D=calcium carbonate + vitamin d3|Calbo D=calcium carbonate + vitamin d3|Coralcal D=calcium carbonate + vitamin d3|Zif=ferrous fumarate + folic acid + zinc|Feofol=ferrous sulfate + folic acid|Folison=folic acid|Bextram Gold=multivitamin|Filwel Gold=multivitamin|Zinc B=zinc|Baby Zinc=zinc|
Orsaline-N=oral rehydration salts|SMC Orsaline=oral rehydration salts|Motigut=domperidone|Omidon=domperidone|Ondem=ondansetron|Emistat=ondansetron|Itopa=itopride|Algin=tiemonium methylsulfate|Viset=tiemonium methylsulfate|Meverin=mebeverine|Imotil=loperamide|Avolac=lactulose|Antacid Plus=aluminium hydroxide + magnesium hydroxide|Entacyd Plus=aluminium hydroxide + magnesium hydroxide + simethicone|
Naprosyn=naproxen|Napro A=naproxen + esomeprazole|Clofenac=diclofenac|Voltalin=diclofenac|Reumacap=indomethacin|Flexi=aceclofenac|Etorix=etoricoxib|Tory=etoricoxib|Torax=ketorolac|Rolac=ketorolac|Tramadol=tramadol|Ultracet=tramadol + paracetamol|Anadol=tramadol|Myolax=tolperisone|Tolpa=tolperisone|Flexilax=orphenadrine + paracetamol|Feburic=febuxostat|Zyloric=allopurinol|
Ventolin=salbutamol|Sultolin=salbutamol|Brodil=salbutamol|Azmasol=salbutamol|Doxiva=doxofylline|Ambrox=ambroxol|Mucolite=ambroxol|Tusca=dextromethorphan + guaifenesin|Adovas=adhatoda vasica|
Thyrox=levothyroxine|Eltroxin=levothyroxine|Neo-Mercazole=carbimazole|Cortan=prednisolone|Deltasone=prednisone|Dexa=dexamethasone|Oradexon=dexamethasone|Cinaron=cinnarizine|Stugeron=cinnarizine|Vertina=betahistine|Tranex=tranexamic acid|Anarex=orphenadrine + paracetamol|
নাপা=প্যারাসিটামল|সেকলো=ওমিপ্রাজল|ফেক্সো=ফেক্সোফেনাডিন|মোনাস=মন্টিলুকাস্ট|ম্যাক্সপ্রো=ইসোমিপ্রাজল|সারজেল=ইসোমিপ্রাজল|অ্যালাট্রল=সেটিরিজিন|ফ্লাজিল=মেট্রোনিডাজল|জিম্যাক্স=অ্যাজিথ্রোমাইসিন|কমেট=মেটফরমিন
`
  .split(/[|\n]/)
  .map((s) => s.trim())
  .filter(Boolean)
  .map((pair) => pair.split('=') as [string, string])
