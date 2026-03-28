using Microsoft.AspNetCore.Mvc;
using MoskGIS.API.Models;
using MoskGIS.API.Services;

namespace MoskGIS.API.Controllers;

[ApiController]
[Route("api/[controller]")]
public class GeoFeaturesController : ControllerBase
{
    private readonly GeoFeatureService _service;

    public GeoFeaturesController(GeoFeatureService service)
    {
        _service = service;
    }

    // GET api/geofeatures
    [HttpGet]
    public async Task<IActionResult> GetAll()
    {
        var features = await _service.GetAllAsync();
        return Ok(features);
    }

    // GET api/geofeatures/5
    [HttpGet("{id}")]
    public async Task<IActionResult> GetById(int id)
    {
        var feature = await _service.GetByIdAsync(id);
        return feature is null ? NotFound() : Ok(feature);
    }

    // POST api/geofeatures
    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CreateFeatureDto dto)
    {
        if (string.IsNullOrWhiteSpace(dto.GeoJson))
            return BadRequest("GeoJSON boş olamaz.");

        try
        {
            var created = await _service.CreateAsync(dto);
            // 201 Created + Location header — REST standardı
            return CreatedAtAction(nameof(GetById), new { id = created.Id }, created);
        }
        catch (Exception ex)
        {
            // Geçersiz GeoJSON gelirse parse hatası burada yakalanır
            return BadRequest($"Geçersiz GeoJSON: {ex.Message}");
        }
    }

    // PUT api/geofeatures/5
    [HttpPut("{id}")]
    public async Task<IActionResult> Update(int id, [FromBody] UpdateFeatureDto dto)
    {
        try
        {
            var updated = await _service.UpdateAsync(id, dto);
            return updated is null ? NotFound() : Ok(updated);
        }
        catch (Exception ex)
        {
            return BadRequest($"Geçersiz GeoJSON: {ex.Message}");
        }
    }

    // DELETE api/geofeatures/5
    [HttpDelete("{id}")]
    public async Task<IActionResult> Delete(int id)
    {
        var result = await _service.DeleteAsync(id);
        return result ? NoContent() : NotFound(); // 204 vs 404
    }

    // POST api/geofeatures/spatial-query
    [HttpPost("spatial-query")]
    public async Task<IActionResult> SpatialQuery([FromBody] SpatialQueryDto dto)
    {
        if (string.IsNullOrWhiteSpace(dto.PolygonGeoJson))
            return BadRequest("Polygon GeoJSON boş olamaz.");

        try
        {
            var results = await _service.GetFeaturesWithinPolygonAsync(dto);
            return Ok(results);
        }
        catch (ArgumentException ex)
        {
            return BadRequest(ex.Message);
        }
    }
}