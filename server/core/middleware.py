def permissions_policy(get_response):
    def mw(request):
        r = get_response(request)
        r["Permissions-Policy"] = "geolocation=(self), bluetooth=(self), screen-wake-lock=(self), camera=(), microphone=()"
        return r
    return mw
