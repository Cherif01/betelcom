import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ServiceAutoriserComponent } from './service-autoriser.component';

describe('ServiceAutoriserComponent', () => {
  let component: ServiceAutoriserComponent;
  let fixture: ComponentFixture<ServiceAutoriserComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ServiceAutoriserComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ServiceAutoriserComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
