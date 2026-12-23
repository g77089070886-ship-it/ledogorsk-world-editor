//! Load a Ledogorsk v2 world as chunked terrain and imported meshes.
use bevy::{asset::RenderAssetUsages, mesh::Indices, prelude::*,
    render::render_resource::{PrimitiveTopology, Extent3d, TextureDimension, TextureFormat}};
use base64::Engine;
use serde::Deserialize;
use std::path::Path;

#[derive(Debug, Clone, Deserialize)]
pub struct World {
    pub version: u32,
    pub width: u32,
    pub height: u32,
    pub tiles: Vec<String>,
    pub heights: Vec<f32>,
    pub objects: Vec<WorldObject>,
    #[serde(default)]
    pub assets: Vec<WorldAsset>,
    #[serde(default)]
    pub environment: WorldEnvironment,
}

/// Presentation metadata; games can choose how to apply lighting and weather.
#[derive(Debug, Clone, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct WorldEnvironment {
    pub hour: f32, pub weather: String, pub wind: f32, pub light: f32,
    pub season: String, pub sun_angle: f32, pub shadows: bool, pub lamp_lights: bool,
}
impl Default for WorldEnvironment {
    fn default() -> Self {Self {hour:14.0,weather:"clear".into(),wind:0.2,light:1.0,
        season:"summer".into(),sun_angle:0.0,shadows:true,lamp_lights:true}}
}
impl WorldEnvironment {
    pub fn sun_direction(&self) -> Vec3 {
        let alt=((self.hour-6.0)*std::f32::consts::PI/12.0).sin();
        let y=alt.max(0.09);let angle=(self.hour-6.0)*std::f32::consts::PI/12.0+self.sun_angle.to_radians();
        let horizontal=(1.0-y*y).max(0.0).sqrt();
        Vec3::new(angle.cos()*horizontal,y,angle.sin()*horizontal).normalize_or_zero()
    }
    pub fn sun_strength(&self)->f32 {(((self.hour-6.0)*std::f32::consts::PI/12.0).sin()*1.25).clamp(0.0,1.0)}
}
#[derive(Debug, Clone, Deserialize)]
pub struct WorldObject {
    pub id: String,
    pub kind: String,
    pub x: f32,
    pub y: f32,
    pub z: f32,
    pub rotation: f32,
    pub scale: f32,
    #[serde(default)]
    pub asset: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct WorldAsset {
    pub id: String,
    pub vertices: Vec<f32>,
    pub indices: Vec<u32>,
    #[serde(default)]
    pub uvs: Vec<f32>,
    #[serde(default)]
    pub surfaces: Vec<WorldSurface>,
    #[serde(default)]
    pub textures: Vec<String>,
}
#[derive(Debug, Clone, Deserialize)]
pub struct WorldSurface {
    pub start: usize,
    pub count: usize,
    pub color: [f32; 3],
    pub texture: Option<usize>,
}
impl World {
    pub fn from_json(text: &str) -> Result<Self, String> {
        if text.len() > 30_000_000 { return Err("World file exceeds 30 MB".into()); }
        let w: World = serde_json::from_str(text).map_err(|e| e.to_string())?;
        if w.version != 2 || !(1..=256).contains(&w.width) || !(1..=256).contains(&w.height) {
            return Err("Invalid version or world dimensions".into());
        }
        let e=&w.environment;
        if !(0.0..=24.0).contains(&e.hour)||!(0.0..=1.0).contains(&e.wind)||!(0.0..=2.0).contains(&e.light)||!(0.0..=360.0).contains(&e.sun_angle)
            ||!matches!(e.season.as_str(),"summer"|"autumn"|"winter")||!matches!(e.weather.as_str(),"clear"|"fog"|"rain"|"snow"){return Err("Invalid environment".into());}
        let count = (w.width * w.height) as usize;
        if w.tiles.len() != count || w.heights.len() != count || w.objects.len() > 4000 {
            return Err("Invalid world data length".into());
        }
        if w.tiles.iter().any(|t| !matches!(t.as_str(), "grass"|"road"|"water"|"forest"|"building"))
            || w.heights.iter().any(|h| !h.is_finite() || !(-8.0..=24.0).contains(h)) {
            return Err("Invalid terrain data".into());
        }
        let mut asset_ids = std::collections::HashSet::new();
        let mut total_geometry=0usize;
        let mut total_textures=0usize;
        if w.assets.len()>32 {return Err("Too many assets".into());}
        for a in &w.assets {
            if !asset_ids.insert(a.id.as_str()) || a.vertices.is_empty() || a.vertices.len()%3!=0 || a.vertices.len()>90000
                || a.vertices.iter().any(|v| !v.is_finite()||v.abs()>10000.0)
                || a.indices.is_empty() || a.indices.len()%3!=0 || a.indices.len()>180000
                || a.indices.iter().any(|&i| i as usize>=a.vertices.len()/3)
                || (!a.uvs.is_empty() && (a.uvs.len()!=a.vertices.len()/3*2 || a.uvs.iter().any(|v|!v.is_finite()||v.abs()>10000.0)))
                || a.surfaces.len()>3000 || a.textures.len()>32 {return Err("Invalid model mesh".into());}
            total_geometry+=a.vertices.len()+a.indices.len();
            for t in &a.textures {
                total_textures+=t.len();
                if t.len()>4_100_000 || !(t.starts_with("data:image/png;base64,")||t.starts_with("data:image/jpeg;base64,")) {return Err("Invalid texture".into());}
            }
            let mut end=0usize;
            for f in &a.surfaces {
                if f.start!=end || f.count<3 || f.count%3!=0 || f.count>a.indices.len().saturating_sub(f.start)
                    || f.color.iter().any(|v|!v.is_finite()||!(0.0..=1.0).contains(v))
                    || f.texture.is_some_and(|i| i>=a.textures.len()||a.uvs.is_empty()) {return Err("Invalid mesh surface".into());}
                end+=f.count;
            }
            if !a.surfaces.is_empty() && end!=a.indices.len(){return Err("Incomplete mesh surfaces".into());}
        }
        if total_geometry>900000||total_textures>8_000_000{return Err("Model data budget exceeded".into());}
        let mut ids = std::collections::HashSet::new();
        for o in &w.objects {
            if !ids.insert(&o.id) || !matches!(o.kind.as_str(),"tree"|"pine"|"rock"|"house"|"car"|"lamp"|"model")
                || !o.x.is_finite() || !o.z.is_finite() || !o.y.is_finite() || !o.rotation.is_finite()
                || o.x < 0.0 || o.z < 0.0 || o.x >= w.width as f32 || o.z >= w.height as f32
                || !(-8.0..=24.0).contains(&o.y) || !(0.1..=8.0).contains(&o.scale)
                || (o.kind=="model" && !o.asset.as_deref().is_some_and(|id|asset_ids.contains(id))) {
                return Err("Invalid object data".into());
            }
        }
        Ok(w)
    }

    pub fn height_at(&self, x: f32, z: f32) -> f32 {
        if x < 0.0 || z < 0.0 || x >= self.width as f32 || z >= self.height as f32 {
            return 0.0;
        }
        self.heights[(z.floor() as u32 * self.width + x.floor() as u32) as usize]
    }
    /// Bilinear source elevations at cell centres, including clamped map edges.
    fn weights(&self,x:f32,z:f32,blend:bool)->[(usize,f32);4]{
        let u=(x-0.5).clamp(0.0,(self.width-1)as f32);let v=(z-0.5).clamp(0.0,(self.height-1)as f32);
        let a=u.floor()as u32;let b=v.floor()as u32;let c=(a+1).min(self.width-1);let d=(b+1).min(self.height-1);
        let(mut tx,mut tz)=(u-a as f32,v-b as f32);if blend{tx=tx*tx*(3.0-2.0*tx);tz=tz*tz*(3.0-2.0*tz);}
        [((b*self.width+a)as usize,(1.0-tx)*(1.0-tz)),((b*self.width+c)as usize,tx*(1.0-tz)),((d*self.width+a)as usize,(1.0-tx)*tz),((d*self.width+c)as usize,tx*tz)]
    }
    fn sample_height(&self,x:f32,z:f32)->f32{self.weights(x,z,false).iter().map(|&(i,w)|self.heights[i]*w).sum()}
    /// Height on the continuous half-cell triangular mesh, in grid units.
    /// height_at remains the original discrete data lookup.
    pub fn surface_height_at(&self,x:f32,z:f32)->f32{
        let a=(x*2.0).floor()*0.5;let b=(z*2.0).floor()*0.5;let dx=((x-a)*2.0).clamp(0.0,1.0);let dz=((z-b)*2.0).clamp(0.0,1.0);
        let h0=self.sample_height(a,b);let h1=self.sample_height(a+0.5,b);let h2=self.sample_height(a+0.5,b+0.5);let h3=self.sample_height(a,b+0.5);
        if dx>=dz{h0+(h1-h0)*dx+(h2-h1)*dz}else{h0+(h2-h3)*dx+(h3-h0)*dz}
    }

}

#[derive(Resource, Clone)]
pub struct LedogorskWorld(pub World);

#[derive(Component)]
pub struct LedogorskTile {
    pub x: u32,
    pub z: u32,
    pub terrain: String,
}

#[derive(Component)]
pub struct LedogorskChunk { pub origin_x:u32, pub origin_z:u32, pub width:u32, pub height:u32 }

#[derive(Component)]
pub struct LedogorskObject {
    pub id: String,
    pub kind: String,
}

pub struct LedogorskPlugin {
    world: World,
    cell_size: f32,
}

impl LedogorskPlugin {
    pub fn from_world(world: World, cell_size: f32) -> Result<Self, String> {
        if !cell_size.is_finite() || cell_size <= 0.0 {
            return Err("Cell size must be positive and finite".into());
        }
        Ok(Self { world, cell_size })
    }
    pub fn from_path(path: impl AsRef<Path>, cell_size: f32) -> Result<Self, String> {
        let text = std::fs::read_to_string(path).map_err(|e| e.to_string())?;
        Self::from_world(World::from_json(&text)?, cell_size)
    }
}
#[derive(Resource)]
struct CellSize(f32);

impl Plugin for LedogorskPlugin {
    fn build(&self, app: &mut App) {
        app.insert_resource(LedogorskWorld(self.world.clone()))
            .insert_resource(CellSize(self.cell_size))
            .add_systems(Startup, spawn_world);
    }
}
fn terrain_color(t: &str,season:&str) -> Color {
    if season=="winter" {return match t {"road"=>Color::srgb(0.45,0.49,0.53),"water"=>Color::srgb(0.55,0.68,0.76),"forest"=>Color::srgb(0.64,0.72,0.74),"building"=>Color::srgb(0.75,0.80,0.82),_=>Color::srgb(0.82,0.86,0.89)};}
    if season=="autumn" {if t=="grass"{return Color::srgb(0.67,0.57,0.32);}if t=="forest"{return Color::srgb(0.60,0.47,0.28);}}
    match t {
        "road" => Color::srgb(0.54,0.55,0.50),
        "water" => Color::srgb(0.21,0.48,0.60),
        "forest" => Color::srgb(0.20,0.35,0.25),
        "building" => Color::srgb(0.64,0.54,0.46),
        _ => Color::srgb(0.41,0.53,0.31),
    }
}
fn object_color(t: &str) -> Color {
    match t {
        "tree"|"pine" => Color::srgb(0.28,0.52,0.29),
        "house" => Color::srgb(0.71,0.52,0.38),
        "car" => Color::srgb(0.36,0.53,0.70),
        "lamp" => Color::srgb(0.75,0.72,0.55),
        _ => Color::srgb(0.65,0.65,0.65),
    }
}
fn mesh_from_parts(pos: Vec<[f32;3]>, indices: Vec<u32>, uv: Vec<[f32;2]>, colors: Option<Vec<[f32;4]>>) -> Mesh {
    let mut mesh=Mesh::new(PrimitiveTopology::TriangleList,RenderAssetUsages::default())
        .with_inserted_attribute(Mesh::ATTRIBUTE_POSITION,pos)
        .with_inserted_attribute(Mesh::ATTRIBUTE_UV_0,uv)
        .with_inserted_indices(Indices::U32(indices))
        .with_computed_normals();
    if let Some(colors)=colors {mesh.insert_attribute(Mesh::ATTRIBUTE_COLOR,colors);}
    mesh
}
fn decode_texture(uri:&str)->Option<Image>{
    let (prefix,encoded)=uri.split_once(",")?;
    let format=match prefix{"data:image/png;base64"=>image::ImageFormat::Png,"data:image/jpeg;base64"=>image::ImageFormat::Jpeg,_=>return None};
    let bytes=base64::engine::general_purpose::STANDARD.decode(encoded).ok()?;
    let(dimx,dimy)=image::ImageReader::with_format(std::io::Cursor::new(&bytes),format).into_dimensions().ok()?;
    if dimx==0||dimy==0||dimx>4096||dimy>4096{return None;}
    let data=image::load_from_memory_with_format(&bytes,format).ok()?.into_rgba8().into_raw();
    Some(Image::new(Extent3d{width:dimx,height:dimy,depth_or_array_layers:1},TextureDimension::D2,data,TextureFormat::Rgba8UnormSrgb,RenderAssetUsages::default()))
}
fn chunk_mesh(w:&World,x0:u32,z0:u32,cw:u32,ch:u32,s:f32)->Mesh{
    let mut positions=Vec::new();let mut indices=Vec::new();let mut uv=Vec::new();let mut colors=Vec::new();let mut normals=Vec::new();
    let stride=cw*2+1;
    for iz in 0..=ch*2 {for ix in 0..=cw*2 {
        let x=x0 as f32+ix as f32*0.5;let z=z0 as f32+iz as f32*0.5;
        let y=w.sample_height(x,z);positions.push([x*s,y*s,z*s]);uv.push([x/2.3,z/2.3]);
        let mut col=[0.0,0.0,0.0,1.0];for (i,weight) in w.weights(x,z,true){let c=terrain_color(&w.tiles[i],&w.environment.season).to_linear();col[0]+=c.red*weight;col[1]+=c.green*weight;col[2]+=c.blue*weight;}
        colors.push(col);
        let dx=w.sample_height(x+0.5,z)-w.sample_height(x-0.5,z);let dz=w.sample_height(x,z+0.5)-w.sample_height(x,z-0.5);
        normals.push(Vec3::new(-dx,1.0,-dz).normalize().to_array());
        if ix<cw*2&&iz<ch*2{let a=iz*stride+ix;let b=a+1;let d=a+stride;let c=d+1;indices.extend([a,c,b,a,d,c]);}
    }}
    // Exterior skirt only; chunk boundaries share world-space samples and normals.
    let edges=[(x0==0,(0..=ch*2).map(|j|j*stride).collect::<Vec<_>>()),(x0+cw==w.width,(0..=ch*2).rev().map(|j|j*stride+cw*2).collect()),(z0==0,(0..=cw*2).rev().collect()),(z0+ch==w.height,(0..=cw*2).map(|i|ch*2*stride+i).collect())];
    for (enabled,edge) in edges{if !enabled{continue;}for pair in edge.windows(2){let p=positions[pair[0]as usize];let q=positions[pair[1]as usize];let low=(-0.45*s).min(p[1]).min(q[1]);let base=positions.len()as u32;
        positions.extend([[p[0],low,p[2]],[q[0],low,q[2]],q,p]);uv.extend([[0.0,0.0];4]);colors.extend([[0.19,0.16,0.13,1.0];4]);let normal=Vec3::new(p[2]-q[2],0.0,q[0]-p[0]).normalize_or_zero().to_array();normals.extend([normal;4]);indices.extend([base,base+1,base+2,base,base+2,base+3]);}}
    Mesh::new(PrimitiveTopology::TriangleList,RenderAssetUsages::default())
        .with_inserted_attribute(Mesh::ATTRIBUTE_POSITION,positions)
        .with_inserted_attribute(Mesh::ATTRIBUTE_UV_0,uv)
        .with_inserted_attribute(Mesh::ATTRIBUTE_COLOR,colors)
        .with_inserted_attribute(Mesh::ATTRIBUTE_NORMAL,normals)
        .with_inserted_indices(Indices::U32(indices))
}

fn spawn_world(
    mut commands: Commands,
    world: Res<LedogorskWorld>,
    size: Res<CellSize>,
    mut meshes: ResMut<Assets<Mesh>>,
    mut materials: ResMut<Assets<StandardMaterial>>,
    mut images: ResMut<Assets<Image>>,
) {
    let s = size.0;let w = &world.0;
    let ground=materials.add(StandardMaterial{base_color:Color::WHITE,..default()});
    let marker_mesh=meshes.add(Cuboid::new(1.0,1.0,1.0));
    let object_materials:std::collections::HashMap<_,_>=["tree","pine","rock","house","car","lamp","model"].into_iter().map(|k|(k,materials.add(object_color(k)))).collect();
    for z in (0..w.height).step_by(16){for x in (0..w.width).step_by(16){
        let cw=(w.width-x).min(16);let ch=(w.height-z).min(16);
        commands.spawn((LedogorskChunk{origin_x:x,origin_z:z,width:cw,height:ch},Mesh3d(meshes.add(chunk_mesh(w,x,z,cw,ch,s))),MeshMaterial3d(ground.clone()),Transform::default()));
    }}
    let mut model_handles=std::collections::HashMap::<&str, Vec<(Handle<Mesh>,Handle<StandardMaterial>)>>::new();
    for asset in &w.assets{
        let positions:Vec<[f32;3]>=asset.vertices.chunks_exact(3).map(|v|[v[0],v[1],v[2]]).collect();
        let uv:Vec<[f32;2]>=if asset.uvs.is_empty(){vec![[0.0,0.0];positions.len()]}else{asset.uvs.chunks_exact(2).map(|v|[v[0],v[1]]).collect()};
        let textures:Vec<_>=asset.textures.iter().map(|t|decode_texture(t).map(|img|images.add(img))).collect();
        let legacy=[WorldSurface{start:0,count:asset.indices.len(),color:[0.75,0.65,0.8],texture:None}];
        let surfaces=if asset.surfaces.is_empty(){legacy.as_slice()}else{asset.surfaces.as_slice()};
        let mut handles=Vec::new();
        for surface in surfaces{
            let ids=&asset.indices[surface.start..surface.start+surface.count];
            // Expand only vertices used by this surface to avoid copying unused geometry per material.
            let pos:Vec<[f32;3]>=ids.iter().map(|&i|positions[i as usize]).collect();
            let texcoords=ids.iter().map(|&i|uv[i as usize]).collect();
            let idx=(0..pos.len() as u32).collect();
            let mesh=meshes.add(mesh_from_parts(pos,idx,texcoords,None));
            let [r,g,b]=surface.color;
            let material=materials.add(StandardMaterial{base_color:Color::linear_rgb(r,g,b),base_color_texture:surface.texture.and_then(|i|textures.get(i).cloned().flatten()),..default()});
            handles.push((mesh,material));
        }
        model_handles.insert(asset.id.as_str(),handles);
    }
    for o in &w.objects {
        let f=o.scale*s;let h=(w.surface_height_at(o.x,o.z)+o.y)*s;let rot=Quat::from_rotation_y(o.rotation.to_radians());
        if let Some(handles)=o.asset.as_deref().and_then(|id|model_handles.get(id)){
            for (mesh,mat) in handles {commands.spawn((LedogorskObject{id:o.id.clone(),kind:o.kind.clone()},Mesh3d(mesh.clone()),MeshMaterial3d(mat.clone()),Transform::from_xyz(o.x*s,h,o.z*s).with_rotation(rot).with_scale(Vec3::splat(f))));}
            continue;
        }
        let (width,height,depth)=match o.kind.as_str(){"tree"|"pine"=>(0.7,1.8,0.7),"house"=>(1.6,1.6,1.3),"car"=>(0.7,0.65,1.4),"lamp"=>(0.12,2.2,0.12),_=>(0.7,0.7,0.7)};
        commands.spawn((LedogorskObject{id:o.id.clone(),kind:o.kind.clone()},Mesh3d(marker_mesh.clone()),MeshMaterial3d(object_materials[o.kind.as_str()].clone()),Transform::from_xyz(o.x*s,h+height*f/2.0,o.z*s).with_rotation(rot).with_scale(Vec3::new(width*f,height*f,depth*f))));
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn reads_world() {
        let world = World::from_json(r#"{"version":2,"width":1,"height":1,"tiles":["grass"],"heights":[2.0],"objects":[]}"#).unwrap();
        assert_eq!(world.height_at(0.5,0.5),2.0);
        assert!(LedogorskPlugin::from_world(world, 0.0).is_err());
    }
    #[test]
    fn accepts_extended_map_and_height() {
        let world = serde_json::json!({"version":2,"width":256,"height":256,
            "tiles":vec!["grass";65536],"heights":vec![0.0;65536],"objects":[]});
        let parsed=World::from_json(&world.to_string()).unwrap();
        assert_eq!(parsed.height_at(255.5,255.5),0.0);
        let mut invalid=world;
        invalid["width"]=serde_json::json!(257);
        assert!(World::from_json(&invalid.to_string()).is_err());
    }
    #[test]
    fn environment_defaults_and_night_metadata() {
        let w=World::from_json(r#"{"version":2,"width":1,"height":1,"tiles":["grass"],"heights":[0],"objects":[]}"#).unwrap();
        assert_eq!(w.environment.season,"summer");
        let night=World::from_json(r#"{"version":2,"width":1,"height":1,"tiles":["grass"],"heights":[0],"objects":[],"environment":{"hour":22,"season":"winter","sunAngle":90}}"#).unwrap();
        assert_eq!(night.environment.sun_strength(),0.0);assert_eq!(night.environment.sun_angle,90.0);
    }
    #[test]
    fn smooth_surface_preserves_centres_and_interpolates_edges() {
        let w=World::from_json(r#"{"version":2,"width":2,"height":2,"tiles":["grass","road","forest","water"],"heights":[0,2,4,6],"objects":[]}"#).unwrap();
        assert_eq!(w.surface_height_at(0.5,0.5),0.0);assert_eq!(w.surface_height_at(1.5,1.5),6.0);
        assert_eq!(w.surface_height_at(1.0,1.0),3.0);assert_eq!(w.surface_height_at(1.0,0.5),1.0);
        let _mesh=chunk_mesh(&w,0,0,2,2,1.0);
    }
    #[test]
    fn rejects_bad_lengths() {
        assert!(World::from_json(r#"{"version":2,"width":3,"height":1,"tiles":["grass"],"heights":[2],"objects":[]}"#).is_err());
    }
}
