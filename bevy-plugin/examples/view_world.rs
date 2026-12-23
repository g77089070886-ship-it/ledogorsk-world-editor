use bevy::prelude::*;
use ledogorsk_bevy::LedogorskPlugin;
fn main() {
    let path = std::env::args().nth(1).expect("Pass path to exported world JSON");
    let plugin = LedogorskPlugin::from_path(path,1.0).expect("valid world JSON");
    App::new()
        .add_plugins(DefaultPlugins)
        .add_plugins(plugin)
        .add_systems(Startup, setup)
        .run();
}
fn setup(mut commands: Commands) {
    commands.spawn((Camera3d::default(),Transform::from_xyz(25.0,30.0,35.0).looking_at(Vec3::new(12.0,0.0,9.0),Vec3::Y)));
    commands.spawn((DirectionalLight { illuminance:12000.0, ..default() }, Transform::from_rotation(Quat::from_euler(EulerRot::XYZ,-0.7,-0.6,0.0))));
}
