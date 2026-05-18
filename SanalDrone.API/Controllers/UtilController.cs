using Microsoft.AspNetCore.Mvc;
using SanalDrone.API.Services;

namespace SanalDrone.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class UtilController : ControllerBase
    {
        private readonly FolderPickerService _folderPicker;

        public UtilController(FolderPickerService folderPicker)
        {
            _folderPicker = folderPicker;
        }

        [HttpGet("pick-folder")]
        public IActionResult PickFolder()
        {
            try
            {
                string? selectedPath = _folderPicker.PickFolder(
                    "Çıktı klasörünü seçin",
                    TimeSpan.FromMinutes(10));

                return Ok(new { path = selectedPath ?? "" });
            }
            catch (TimeoutException ex)
            {
                return StatusCode(408, new { error = ex.Message, path = "" });
            }
            catch (Exception ex)
            {
                Console.WriteLine("[PICK FOLDER ERROR] " + ex.Message);
                return StatusCode(500, new { error = ex.Message, path = "" });
            }
        }
    }
}
