//! Read Ledogorsk tile CSV exports without engine-specific dependencies.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Terrain { Grass, Road, Water, Forest, Building }

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Tile { pub x: u32, pub y: u32, pub terrain: Terrain }

impl Tile {
    /// Return horizontal world coordinates. For Bevy 3D, use these as X and Z.
    pub fn world_xz(&self, cell_size: f32) -> (f32, f32) {
        (self.x as f32 * cell_size, self.y as f32 * cell_size)
    }
}

/// Parse the unquoted CSV format produced by the editor.
pub fn parse_csv(input: &str) -> Result<Vec<Tile>, String> {
    let mut lines = input.lines();
    if lines.next().map(str::trim) != Some("x,y,tile") { return Err("Expected x,y,tile header".into()); }
    let mut result = Vec::new();
    let mut seen = std::collections::HashSet::new();
    for (i, line) in lines.enumerate() {
        let line = line.trim();
        if line.is_empty() { continue; }
        let error = || format!("Invalid tile at line {}", i+2);
        let mut parts = line.split(',');
        let x: u32 = parts.next().ok_or_else(error)?.parse().map_err(|_| error())?;
        let y: u32 = parts.next().ok_or_else(error)?.parse().map_err(|_| error())?;
        let terrain = match parts.next() {
            Some("grass") => Terrain::Grass, Some("road") => Terrain::Road,
            Some("water") => Terrain::Water, Some("forest") => Terrain::Forest,
            Some("building") => Terrain::Building, _ => return Err(error()),
        };
        if parts.next().is_some() || x >= 256 || y >= 256 || !seen.insert((x,y)) { return Err(error()); }
        result.push(Tile { x,y,terrain });
    }
    Ok(result)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn loads_tiles() {
        let data = parse_csv("x,y,tile\n0,0,grass\n1,2,road\n").unwrap();
        assert_eq!(data[1].terrain, Terrain::Road);
        assert_eq!(data[1].world_xz(2.0), (2.0,4.0));
    }
    #[test]
    fn accepts_extended_coordinates() {
        assert!(parse_csv("x,y,tile\n255,255,grass\n").is_ok());
        assert!(parse_csv("x,y,tile\n256,0,grass\n").is_err());
    }
    #[test]
    fn rejects_errors() {
        assert!(parse_csv("bad\n").is_err());
        assert!(parse_csv("x,y,tile\n0,0,unknown\n").is_err());
        assert!(parse_csv("x,y,tile\n0,0,grass\n0,0,road\n").is_err());
    }
}
