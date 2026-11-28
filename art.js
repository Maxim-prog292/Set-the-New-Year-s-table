/* Blender-rendered velvet artwork from RMI_Velvet_Interactive_Complete v02.
   Source canvases/pivots are preserved. Sprite display fits inside the existing
   symbol bounds; gameplay coordinates and collision footprints stay unchanged. */
(()=>{'use strict';
const NS='http://www.w3.org/2000/svg';
const foodNames=["Канапе", "Имбирный пряник", "Торт", "Молочный коктейль", "Запечённая птица", "Багет", "Шоколад", "Виноградный сок", "Стейк с гарниром", "Баночка печенья", "Бургер", "Клубника в шоколаде", "Лимонад", "Пирог", "Пицца", "Кофе с мороженым"];
const clothNames=["Льняная", "Красная", "Хвойная", "Голубая", "Золотая", "Сливовая"];
const media={
  "table-base": {
    "file": "assets/velvet/models/table/table-base.webp",
    "scale": 1.076829
  },
  "chair": {
    "file": "assets/velvet/models/table/chair.webp",
    "scale": 1.085346
  },
  "plate": {
    "file": "assets/velvet/models/table/plate.webp",
    "scale": 1.273081
  },
  "cloth-linen": {
    "file": "assets/velvet/models/table/cloth-linen.webp",
    "scale": 1.076829
  },
  "cloth-burgundy": {
    "file": "assets/velvet/models/table/cloth-burgundy.webp",
    "scale": 1.076829
  },
  "cloth-pine": {
    "file": "assets/velvet/models/table/cloth-pine.webp",
    "scale": 1.076829
  },
  "cloth-blue": {
    "file": "assets/velvet/models/table/cloth-blue.webp",
    "scale": 1.076829
  },
  "cloth-gold": {
    "file": "assets/velvet/models/table/cloth-gold.webp",
    "scale": 1.076829
  },
  "cloth-plum": {
    "file": "assets/velvet/models/table/cloth-plum.webp",
    "scale": 1.076829
  },
  "food-01": {
    "file": "assets/velvet/models/table/food-01.webp",
    "scale": 1.273081
  },
  "food-02": {
    "file": "assets/velvet/models/table/food-02.webp",
    "scale": 1.184399
  },
  "food-03": {
    "file": "assets/velvet/models/table/food-03.webp",
    "scale": 1.205612
  },
  "food-04": {
    "file": "assets/velvet/models/table/food-04.webp",
    "scale": 1.170667
  },
  "food-05": {
    "file": "assets/velvet/models/table/food-05.webp",
    "scale": 1.273081
  },
  "food-06": {
    "file": "assets/velvet/models/table/food-06.webp",
    "scale": 1.085346
  },
  "food-07": {
    "file": "assets/velvet/models/table/food-07.webp",
    "scale": 1.10049
  },
  "food-08": {
    "file": "assets/velvet/models/table/food-08.webp",
    "scale": 1.094526
  },
  "food-09": {
    "file": "assets/velvet/models/table/food-09.webp",
    "scale": 1.273081
  },
  "food-10": {
    "file": "assets/velvet/models/table/food-10.webp",
    "scale": 1.112617
  },
  "food-11": {
    "file": "assets/velvet/models/table/food-11.webp",
    "scale": 1.177493
  },
  "food-12": {
    "file": "assets/velvet/models/table/food-12.webp",
    "scale": 1.273081
  },
  "food-13": {
    "file": "assets/velvet/models/table/food-13.webp",
    "scale": 1.082788
  },
  "food-14": {
    "file": "assets/velvet/models/table/food-14.webp",
    "scale": 1.273081
  },
  "food-15": {
    "file": "assets/velvet/models/table/food-15.webp",
    "scale": 1.273081
  },
  "food-16": {
    "file": "assets/velvet/models/table/food-16.webp",
    "scale": 1.233089
  }
};
const clothStates=['linen','burgundy','pine','blue','gold','plum'];
const library=document.createElementNS(NS,'svg');library.setAttribute('aria-hidden','true');library.setAttribute('width','0');library.setAttribute('height','0');library.setAttribute('data-velvet','true');library.style.cssText='position:absolute;overflow:hidden;pointer-events:none';
const defs=document.createElementNS(NS,'defs');library.append(defs);document.body.prepend(library);
function node(name,attrs={},parent){const el=document.createElementNS(NS,name);for(const[key,value]of Object.entries(attrs))el.setAttribute(key,String(value));if(parent)parent.append(el);return el;}
function image(parent,name,x,y,width,height){return node('image',{href:media[name].file,x,y,width,height,preserveAspectRatio:'xMidYMid meet','pointer-events':'none'},parent);}
function symbol(id,name,width,height,fit=true){const s=node('symbol',{id,viewBox:`0 0 ${width} ${height}`,'data-velvet':'true'},defs),scale=fit?media[name].scale:1;image(s,name,(width-width*scale)/2,(height-height*scale)/2,width*scale,height*scale);return s;}
for(let i=1;i<=16;i++)symbol('table-food-'+i,'food-'+String(i).padStart(2,'0'),140,120);
symbol('table-plate','plate',140,120);symbol('table-chair','chair',100,150);
for(let i=0;i<6;i++){const p=node('pattern',{id:'table-cloth-'+i,width:1,height:1,patternUnits:'objectBoundingBox',viewBox:'0 0 140 80'},defs);node('rect',{x:0,y:0,width:140,height:80,rx:10,fill:['#e6dcc1','#740008','#425c34','#83a8ad','#ceb071','#826671'][i]},p);image(p,'cloth-'+clothStates[i],-7,-51,154,181);}
function use(parent,id,x,y,width,height){return node('use',{href:'#'+id,x,y,width,height},parent);}
function renderTable(svg,clothIndex=0){svg.replaceChildren();svg.setAttribute('viewBox','0 0 800 1040');svg.setAttribute('data-velvet','true');const index=Number.isInteger(clothIndex)&&clothIndex>=0&&clothIndex<6?clothIndex:0;svg.dataset.cloth=String(index);
// Keep the same 800×1040 scene and the original four seating anchors.
const chairs=node('g',{'aria-hidden':'true','pointer-events':'none'},svg);
use(chairs,'table-chair',4,260,110,160).setAttribute('transform','rotate(-90 59 340)');
use(chairs,'table-chair',4,620,110,160).setAttribute('transform','rotate(-90 59 700)');
use(chairs,'table-chair',686,260,110,160).setAttribute('transform','rotate(90 741 340)');
use(chairs,'table-chair',686,620,110,160).setAttribute('transform','rotate(90 741 700)');
image(svg,'table-base',0,0,800,1040);image(svg,'cloth-'+clothStates[index],0,0,800,1040);
return svg;}
function makePreview(svg){renderTable(svg,1);const positions=[[5,275,365,245,210],[1,136,209,168,144],[14,457,232,190,163],[12,139,684,180,154],[3,462,657,169,145],[8,300,132,155,133],[13,500,474,140,120],[6,177,473,170,146],[2,326,754,150,129]];for(const[id,x,y,w,h]of positions)use(svg,'table-food-'+id,x,y,w,h);return svg;}
window.TableArt={renderTable,makePreview,use,foodNames,clothNames};
})();
