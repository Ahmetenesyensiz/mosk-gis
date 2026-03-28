using NetTopologySuite.Geometries;

namespace MoskGIS.API.Models;

public class GeoFeature
{
    public int Id { get; set; }

    // Sözel bilgiler
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }

    // Geometri tipi: "Point", "LineString", "Polygon"
    // Bunu ayrıca tutmak, frontend'e "bu katmanda ne var?" diye
    // sormayı kolaylaştırır — tüm geometriyi çekmeden filtre yapabilirsin
    public string GeometryType { get; set; } = string.Empty;

    // *** Projenin kalbi burası ***
    // NetTopologySuite'in base Geometry tipi.
    // Point, LineString, Polygon hepsi bundan türer.
    // EF Core + Npgsql bu kolonu PostGIS'te "geometry" olarak yaratır.
    public Geometry Shape { get; set; } = null!;

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? UpdatedAt { get; set; }
}