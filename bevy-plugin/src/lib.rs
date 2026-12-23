//! Load a Ledogorsk v2 world as simple Bevy terrain and placeholder objects.
use bevy::prelude::*;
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
}

impl World {
    pub fn from_json(text: &str) -> Result<Self, String> {
        let w: World = serde_json::from_str(text).map_err(|e| e.to_string())?;
        if w.version != 2 || !(1..=128).contains(&w.width) || !(1..=128).contains(&w.height) {
            return Err("Invalid version or world dimensions".into());
        }
        let count = (w.width * w.height) as usize;
        if w.tiles.len() != count || w.heights.len() != count || w.objects.len() > 4000 {
            return Err("Invalid world data length".into());
        }
        if w.tiles.iter().any(|t| !matches!(t.as_str(), "grass"|"road"|"water"|"forest"|"building"))
            || w.heights.iter().any(|h| !h.is_finite() || !(-8.0..=24.0).contains(h)) {
            return Err("Invalid terrain data".into());
        }
        let mut ids = std::collections::HashSet::new();
        for o in &w.objects {
            if !ids.insert(&o.id) || !matches!(o.kind.as_str(),"tree"|"pine"|"rock"|"house"|"car"|"lamp"|"model")
                || !o.x.is_finite() || !o.z.is_finite() || !o.y.is_finite() || !o.rotation.is_finite()
                || o.x < 0.0 || o.z < 0.0 || o.x >= w.width as f32 || o.z >= w.height as f32
                || !(-8.0..=24.0).contains(&o.y) || !(0.1..=8.0).contains(&o.scale) {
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
fn terrain_color(t: &str) -> Color {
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
fn spawn_world(
    mut commands: Commands,
    world: Res<LedogorskWorld>,
    size: Res<CellSize>,
    mut meshes: ResMut<Assets<Mesh>>,
    mut materials: ResMut<Assets<StandardMaterial>>,
) {
    let s = size.0;
    let w = &world.0;
    let tile_mesh = meshes.add(Cuboid::new(s, 1.0, s));
    let marker_mesh = meshes.add(Cuboid::new(1.0, 1.0, 1.0));
    let tile_materials: std::collections::HashMap<_,_> = ["grass","road","water","forest","building"]
        .into_iter().map(|k| (k, materials.add(terrain_color(k)))).collect();
    let object_materials: std::collections::HashMap<_,_> = ["tree","pine","rock","house","car","lamp","model"]
        .into_iter().map(|k| (k, materials.add(object_color(k)))).collect();
    for z in 0..w.height {
        for x in 0..w.width {
            let i = (z*w.width+x) as usize;
            let h = w.heights[i]*s;
            // Keep the upper face at the editor elevation; solid columns reach a common base.
            let depth = (w.heights[i]+8.5)*s;
            commands.spawn((
                LedogorskTile { x, z, terrain: w.tiles[i].clone() },
                Mesh3d(tile_mesh.clone()),
                MeshMaterial3d(tile_materials[w.tiles[i].as_str()].clone()),
                Transform::from_xyz((x as f32+0.5)*s,h-depth/2.0,(z as f32+0.5)*s)
                    .with_scale(Vec3::new(1.0,depth,1.0)),
            ));
        }
    }
    for o in &w.objects {
        let (width,height,depth) = match o.kind.as_str() {
            "tree"|"pine" => (0.7,1.8,0.7), "house" => (1.6,1.6,1.3),
            "car" => (0.7,0.65,1.4), "lamp" => (0.12,2.2,0.12), _ => (0.7,0.7,0.7),
        };
        let f = o.scale*s;
        let ground = (w.height_at(o.x,o.z)+o.y)*s;
        commands.spawn((
            LedogorskObject { id:o.id.clone(),kind:o.kind.clone() },
            Mesh3d(marker_mesh.clone()),
            MeshMaterial3d(object_materials[o.kind.as_str()].clone()),
            Transform::from_xyz(o.x*s,ground+height*f/2.0,o.z*s)
                .with_rotation(Quat::from_rotation_y(o.rotation.to_radians()))
                .with_scale(Vec3::new(width*f,height*f,depth*f)),
        ));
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
    fn rejects_bad_lengths() {
        assert!(World::from_json(r#"{"version":2,"width":3,"height":1,"tiles":["grass"],"heights":[2],"objects":[]}"#).is_err());
    }
}
