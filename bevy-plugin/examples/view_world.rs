use bevy::prelude::*;
use ledogorsk_bevy::{LedogorskPlugin, LedogorskWorld};
fn main() {
    let path = std::env::args().nth(1).expect("Pass path to exported world JSON");
    let plugin = LedogorskPlugin::from_path(path,1.0).expect("valid world JSON");
    App::new()
        .add_plugins(DefaultPlugins)
        .add_plugins(plugin)
        .add_systems(Startup, setup)
        .run();
}
fn setup(mut commands: Commands, world: Res<LedogorskWorld>) {
    let w=&world.0;let e=&w.environment;let center=Vec3::new(w.width as f32/2.0,0.0,w.height as f32/2.0);
    let extent=w.width.max(w.height) as f32;
    commands.spawn((Camera3d::default(),Transform::from_translation(center+Vec3::new(extent*0.7,extent*0.85,extent*0.9)).looking_at(center,Vec3::Y)));
    let strength=e.sun_strength();
    let direction=e.sun_direction();
    commands.spawn((DirectionalLight { illuminance:(180.0+strength*12000.0)*e.light, color:if strength>0.05 {Color::srgb(1.0,0.85,0.68)}else{Color::srgb(0.37,0.48,0.80)}, shadow_maps_enabled:e.shadows&&strength>0.05,..default() }, Transform::from_translation(direction*100.0).looking_at(Vec3::ZERO,if direction.y>0.99 {Vec3::Z}else{Vec3::Y})));
    if e.lamp_lights && strength<0.25 {
        for o in w.objects.iter().filter(|o|o.kind=="lamp").take(64) {
            commands.spawn((PointLight { intensity:1800.0,range:6.0,color:Color::srgb(1.0,0.62,0.25),..default() }, Transform::from_xyz(o.x,w.surface_height_at(o.x,o.z)+o.y+2.2*o.scale,o.z)));
        }
    }
}
