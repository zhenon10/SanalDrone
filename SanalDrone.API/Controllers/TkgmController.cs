using Microsoft.AspNetCore.Mvc;
using SanalDrone.API.Models;
using SanalDrone.API.Services;

namespace SanalDrone.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class TkgmController : ControllerBase
    {
        private readonly TkgmService _tkgm;

        public TkgmController(TkgmService tkgm)
        {
            _tkgm = tkgm;
        }

        /// <summary>TKGM iç il kodları ile 81 il listesi (parselsorgu JSON).</summary>
        [HttpGet("iller")]
        public async Task<ActionResult<IReadOnlyList<TkgmModel>>> GetIller()
        {
            return Ok(await _tkgm.GetIllerAsync());
        }

        /// <summary>Seçilen ile ait ilçeler.</summary>
        [HttpGet("ilceler/{ilId}")]
        public async Task<ActionResult<IReadOnlyList<TkgmModel>>> GetIlceler(string ilId)
        {
            return Ok(await _tkgm.GetIlcelerAsync(ilId));
        }

        /// <summary>Seçilen ilçeye ait mahalleler; <c>id</c> alanı parsel sorgusunda kullanılan mahalle kimliğidir.</summary>
        [HttpGet("mahalleler/{ilceId}")]
        public async Task<ActionResult<IReadOnlyList<TkgmModel>>> GetMahalleler(string ilceId)
        {
            return Ok(await _tkgm.GetMahallelerAsync(ilceId));
        }
    }
}
