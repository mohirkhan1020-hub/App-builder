package com.example.adminapp.utils;

import android.app.Application;
import androidx.annotation.NonNull;
import androidx.lifecycle.AndroidViewModel;
import androidx.lifecycle.MutableLiveData;
import com.example.adminapp.models.ChildDevice;
import java.util.List;

public class AdminViewModel extends AndroidViewModel {
    private MutableLiveData<List<ChildDevice>> deviceListLive;

    public AdminViewModel(@NonNull Application application) {
        super(application);
        deviceListLive = new MutableLiveData<>();
    }

    public MutableLiveData<List<ChildDevice>> getDeviceListLive() {
        return deviceListLive;
    }
}